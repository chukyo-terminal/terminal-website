// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { findSlugConflict } from '../[postId]/_lib/post-actions';
import { NewPostSchema } from '../[postId]/_lib/post-form';
import NewPostForm from './_components/form';
import BackLink from '@/components/elements/back-link';
import { postContentsTable, postsTable } from '@/db/schema';
import { getCurrentAccount, requirePermission } from '@/lib/auth';
import { db } from '@/lib/drizzle';
import { logger } from '@/lib/logger';
import { getFiscalYear } from '@/utils/date';

import type { JSX } from 'react';
import type { CreatePostResult } from '../[postId]/_lib/post-form';

export const dynamic = 'force-dynamic';


export default async function NewPostPage(): Promise<JSX.Element> {
  await requirePermission('member');

  async function createNewPost(slug: string, title: string): Promise<CreatePostResult> {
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
      const slugConflict = await findSlugConflict(db, parsed.data.slug);
      if (slugConflict) {
        return { ok: false, error: slugConflict, isSlugConflict: true };
      }
      const postId = await db.transaction(async (tx) => {
        const [post] = await tx
          .insert(postsTable)
          .values({ authorId: currentAccount.id, slug: parsed.data.slug })
          .returning({ id: postsTable.id });
        await tx
          .insert(postContentsTable)
          .values({ postId: post.id, title: parsed.data.title, content: '' });
        return post.id;
      });
      return { ok: true, postId };
    } catch (e) {
      logger.error({ err: e }, 'Failed to create post');
      return { ok: false, error: '投稿の作成に失敗しました。' };
    }
  }

  return (
    <div className="mx-auto flex flex-col gap-6 px-4 py-12">
      <div>
        <BackLink href="/admin/control/posts">投稿一覧</BackLink>
        <h1 className="mt-2 text-2xl">新規投稿</h1>
      </div>
      <NewPostForm expectedYear={getFiscalYear(new Date())} onCreate={createNewPost} />
    </div>
  );
}
