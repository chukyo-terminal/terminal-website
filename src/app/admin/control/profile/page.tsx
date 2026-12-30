// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { and, asc, eq, inArray, isNotNull, ne } from 'drizzle-orm';

import BioManager from './_components/bio-manager';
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
import type { MemberBio, ProfileFormValues } from './_lib/profile';

export const dynamic = 'force-dynamic';


/**
 * 自己紹介を設定している、ほかの会員を取得する。
 *
 * @param excludeId - 除くユーザーのID（ログインしているユーザー）
 * @returns 名前順に並べた会員
 */
async function selectMemberBios(excludeId: number): Promise<MemberBio[]> {
  const users = await db
    .select({ id: usersTable.id, name: usersTable.name, displayName: usersTable.displayName, bio: usersTable.bio })
    .from(usersTable)
    .where(and(isNotNull(usersTable.bio), ne(usersTable.id, excludeId)))
    .orderBy(asc(usersTable.name), asc(usersTable.id));
  const publicAuthors = await db
    .selectDistinct({ id: publishedPostsView.authorId })
    .from(publishedPostsView)
    .where(inArray(publishedPostsView.authorId, users.map(({ id }) => id)));
  const publicAuthorIds = new Set(publicAuthors.map(({ id }) => id));
  return users.map(({ id, name, displayName, bio }) => ({
    id,
    name: displayName || name,
    bio: bio ?? '',
    isPublic: publicAuthorIds.has(id),
  }));
}


/**
 * ログインしているユーザーの、著者のプロフィールの編集ページを生成する。管理者には、ほかの会員の自己紹介も表示する。
 *
 * @returns 生成したページ
 */
export default async function ProfilePage(): Promise<JSX.Element> {
  const account = await requirePermission('member');
  const [user, publicPosts, memberBios] = await Promise.all([
    db
      .select({ bio: usersTable.bio })
      .from(usersTable)
      .where(eq(usersTable.id, account.id))
      .then((result) => result.at(0)),
    // 公開されている記事がない場合は、プロフィールページも公開されない
    db
      .select({ id: publishedPostsView.id })
      .from(publishedPostsView)
      .where(eq(publishedPostsView.authorId, account.id))
      .limit(1),
    shouldShowAdminFeatures().then((isAdmin) => (isAdmin ? selectMemberBios(account.id) : null)),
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
        .set({ bio: parsed.data.bio || null })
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
        .set({ bio: parsed.data.bio || null })
        .where(eq(usersTable.id, userId))
        .returning({ id: usersTable.id });
      return updated.length > 0 ? { ok: true } : { ok: false, error: '会員が見つかりませんでした。' };
    } catch (e) {
      logger.error({ err: e }, 'Failed to update member bio');
      return { ok: false, error: '保存に失敗しました。' };
    }
  }

  return (
    <div className="mx-auto flex flex-col gap-6 px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl">プロフィール</h1>
        {publicPosts.length > 0 && <NewTabLink href={getAuthorPath(account.id)}>公開ページを表示</NewTabLink>}
      </div>
      <ProfileForm initialValues={{ bio: user?.bio ?? '' }} onSave={handleSave} />
      {memberBios && <BioManager initialMembers={memberBios} onUpdate={handleUpdateMember} />}
    </div>
  );
}
