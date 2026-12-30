// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { asc, inArray } from 'drizzle-orm';

import { PostFormSchema } from '../[postId]/_lib/post-form';
import NewPostForm from './_components/form';
import { postContentsTable, postsTable, usersTable } from '@/db/schema';
import { getCurrentAccount, isAdministrator, requirePermission, shouldShowAdminFeatures } from '@/lib/auth';
import { db } from '@/lib/drizzle';
import { logger } from '@/lib/logger';
import { CURRENT_MEMBERSHIP_STATUSES } from '@/utils/membership';

import type { JSX } from 'react';
import type { ActionResult } from '@/types';

export const dynamic = 'force-dynamic';


/**
 * 新規投稿の入力内容のスキーマ。
 */
const NewPostSchema = PostFormSchema.pick({ title: true, slug: true });


/**
 * 著者に指定できるユーザー（在籍中の会員）を取得する。
 *
 * @returns 氏名の順に並べたユーザー
 */
async function selectAuthors() {
  return await db
    .select({ id: usersTable.id, name: usersTable.name, displayName: usersTable.displayName })
    .from(usersTable)
    .where(inArray(usersTable.membershipStatus, CURRENT_MEMBERSHIP_STATUSES))
    .orderBy(asc(usersTable.name), asc(usersTable.id));
}


export default async function NewPostPage(): Promise<JSX.Element> {
  const account = await requirePermission('member');

  async function createNewPost(authorId: number, slug: string, title: string): Promise<ActionResult<number>> {
    'use server';
    const currentAccount = await getCurrentAccount();
    if (!currentAccount) {
      return { ok: false, error: 'ログインしてください。' };
    }
    const parsed = NewPostSchema.safeParse({ slug, title });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? '入力内容が正しくありません。' };
    }
    try {
      // 自分以外を著者にできるのは管理者だけ
      if (authorId !== currentAccount.id) {
        if (!(await isAdministrator(currentAccount, { isFresh: true }))) {
          return { ok: false, error: '自分以外を著者にする権限がありません。' };
        }
        const authors = await selectAuthors();
        if (authors.every(({ id }) => id !== authorId)) {
          return { ok: false, error: '著者に指定したユーザーが見つかりませんでした。' };
        }
      }
      const postId = await db.transaction(async (tx) => {
        const [post] = await tx
          .insert(postsTable)
          .values({ authorId, slug: parsed.data.slug })
          .returning({ id: postsTable.id });
        await tx
          .insert(postContentsTable)
          .values({ postId: post.id, title: parsed.data.title, content: '' });
        return post.id;
      });
      return { ok: true, data: postId };
    } catch (e) {
      logger.error({ err: e }, 'Failed to create post');
      return { ok: false, error: '投稿の作成に失敗しました。' };
    }
  }

  const authors = await shouldShowAdminFeatures() ? await selectAuthors() : [];
  return (
    <div className="mx-auto px-4 py-12">
      <h1 className="text-2xl">新規投稿</h1>
      <NewPostForm currentUserId={account.id} authors={authors} onCreate={createNewPost} />
    </div>
  );
}
