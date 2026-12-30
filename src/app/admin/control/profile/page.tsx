// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { eq } from 'drizzle-orm';

import ProfileForm from './_components/profile-form';
import { ProfileFormSchema } from './_lib/profile';
import NewTabLink from '@/components/elements/new-tab-link';
import { publishedPostsView, usersTable } from '@/db/schema';
import { getCurrentUserId, requirePermission } from '@/lib/auth';
import { db } from '@/lib/drizzle';
import { logger } from '@/lib/logger';
import { getAuthorPath } from '@/utils/author';

import type { JSX } from 'react';
import type { ActionResult } from '@/types';
import type { ProfileFormValues } from './_lib/profile';

export const dynamic = 'force-dynamic';


/**
 * ログインしているユーザーの、著者のプロフィールの編集ページを生成する。
 *
 * @returns 生成したページ
 */
export default async function ProfilePage(): Promise<JSX.Element> {
  const account = await requirePermission('member');
  const [user, publicPosts] = await Promise.all([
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

  return (
    <div className="mx-auto flex flex-col gap-6 px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl">プロフィール</h1>
        {publicPosts.length > 0 && <NewTabLink href={getAuthorPath(account.id)}>公開ページを表示</NewTabLink>}
      </div>
      <ProfileForm initialValues={{ bio: user?.bio ?? '' }} onSave={handleSave} />
    </div>
  );
}
