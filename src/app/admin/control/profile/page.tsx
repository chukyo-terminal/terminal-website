// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { and, asc, eq, inArray, isNotNull, ne, or, sql } from 'drizzle-orm';

import MemberProfileManager from './_components/member-profile-manager';
import ProfileForm from './_components/profile-form';
import { ProfileFormSchema } from './_lib/profile';
import NewTabLink from '@/components/elements/new-tab-link';
import { publishedPostsView, usersTable } from '@/db/schema';
import { checkPermission, getCurrentUserId, requirePermission, shouldShowAdminFeatures } from '@/lib/auth';
import { db } from '@/lib/drizzle';
import { logger } from '@/lib/logger';
import { getAuthorPath } from '@/utils/author';

import type { JSX } from 'react';
import type { ActionResult } from '@/types';
import type { MemberProfile, ProfileFormValues } from './_lib/profile';

export const dynamic = 'force-dynamic';


/**
 * 表示名か自己紹介を設定している、ほかの会員を取得する。
 *
 * @param excludeId - 除くユーザーのID（ログインしているユーザー）
 * @returns 名前順に並べた会員
 */
async function selectMemberProfiles(excludeId: number): Promise<MemberProfile[]> {
  const users = await db
    .select({ id: usersTable.id, name: usersTable.name, displayName: usersTable.displayName, bio: usersTable.bio })
    .from(usersTable)
    .where(and(or(isNotNull(usersTable.displayName), isNotNull(usersTable.bio)), ne(usersTable.id, excludeId)))
    .orderBy(asc(usersTable.name), asc(usersTable.id));
  const publicAuthors = await db
    .selectDistinct({ id: publishedPostsView.authorId })
    .from(publishedPostsView)
    .where(inArray(publishedPostsView.authorId, users.map(({ id }) => id)));
  const publicAuthorIds = new Set(publicAuthors.map(({ id }) => id));
  return users.map(({ id, name, displayName, bio }) => ({
    id,
    name,
    displayName: displayName ?? '',
    bio: bio ?? '',
    isPublic: publicAuthorIds.has(id),
  }));
}


/**
 * プロフィールの入力内容を、保存する値に変換する。自己紹介の最終更新日時は、自己紹介が変わる場合だけ更新する。
 *
 * @param values - 検証済みの入力内容
 * @returns `users` テーブルに保存する値
 */
function toProfileUpdate({ displayName, bio }: ProfileFormValues) {
  const newBio = bio || null;
  return {
    displayName: displayName || null,
    bio: newBio,
    // 右辺の列は更新前の値を参照する
    bioUpdatedAt: sql`CASE WHEN ${usersTable.bio} IS DISTINCT FROM ${newBio}
      THEN now() ELSE ${usersTable.bioUpdatedAt} END`,
  };
}


/**
 * ログインしているユーザーの、著者のプロフィールの編集ページを生成する。管理者には、ほかの会員のプロフィールも表示する。
 *
 * @returns 生成したページ
 */
export default async function ProfilePage(): Promise<JSX.Element> {
  const account = await requirePermission('member');
  const [user, publicPosts, memberProfiles] = await Promise.all([
    db
      .select({ displayName: usersTable.displayName, bio: usersTable.bio })
      .from(usersTable)
      .where(eq(usersTable.id, account.id))
      .then((result) => result.at(0)),
    // 公開されている記事がない場合は、プロフィールページも公開されない
    db
      .select({ id: publishedPostsView.id })
      .from(publishedPostsView)
      .where(eq(publishedPostsView.authorId, account.id))
      .limit(1),
    shouldShowAdminFeatures().then((isAdmin) => (isAdmin ? selectMemberProfiles(account.id) : null)),
  ]);

  async function handleSave(values: ProfileFormValues): Promise<ActionResult> {
    'use server';
    const userId = await getCurrentUserId();
    if (userId === null) {
      return { ok: false, error: 'ログインしてください。' };
    }
    const parsed = ProfileFormSchema.safeParse(values);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? '入力内容が正しくありません。' };
    }
    try {
      await db
        .update(usersTable)
        .set(toProfileUpdate(parsed.data))
        .where(eq(usersTable.id, userId));
      return { ok: true };
    } catch (e) {
      logger.error({ err: e }, 'Failed to save profile');
      return { ok: false, error: '保存に失敗しました。' };
    }
  }

  async function handleUpdateMember(userId: number, values: ProfileFormValues): Promise<ActionResult> {
    'use server';
    const permissionError = await checkPermission('admin');
    if (permissionError) {
      return { ok: false, error: permissionError };
    }
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return { ok: false, error: 'ユーザーIDが正しくありません。' };
    }
    const parsed = ProfileFormSchema.safeParse(values);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? '入力内容が正しくありません。' };
    }
    try {
      const updated = await db
        .update(usersTable)
        .set(toProfileUpdate(parsed.data))
        .where(eq(usersTable.id, userId))
        .returning({ id: usersTable.id });
      return updated.length > 0 ? { ok: true } : { ok: false, error: '会員が見つかりませんでした。' };
    } catch (e) {
      logger.error({ err: e }, 'Failed to update member profile');
      return { ok: false, error: '保存に失敗しました。' };
    }
  }

  return (
    <div className="mx-auto flex flex-col gap-6 px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl">プロフィール</h1>
        {publicPosts.length > 0 && <NewTabLink href={getAuthorPath(account.id)}>公開ページを表示</NewTabLink>}
      </div>
      <ProfileForm
        name={account.name}
        initialValues={{ displayName: user?.displayName ?? '', bio: user?.bio ?? '' }}
        onSave={handleSave}
      />
      {memberProfiles && <MemberProfileManager initialMembers={memberProfiles} onUpdate={handleUpdateMember} />}
    </div>
  );
}
