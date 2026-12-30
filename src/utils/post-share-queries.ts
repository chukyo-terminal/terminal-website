// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { and, asc, eq, gt } from 'drizzle-orm';

import {
  postContentsTable, postShareLinksTable, postTagsTable, postsTable, publishedPostsView, tagsTable, usersTable,
} from '@/db/schema';
import { db } from '@/lib/drizzle';
import { getFiscalYear } from '@/utils/date';
import { isShareToken } from '@/utils/post-share';

import type { ShareLink } from '@/utils/post-share';


/**
 * クエリを実行するオブジェクト（`db` またはトランザクション）。
 */
type Executor = Pick<typeof db, 'select'>;


/**
 * 限定共有のページに表示する、未公開の版。
 */
export type SharedDraft = {
  title: string;
  description: string | null;
  content: string;
  authorName: string;
  tags: { name: string; slug: string }[];
  /** 最後に保存された日時 */
  updatedAt: Date;
};


/**
 * 共有リンクの参照先。
 *
 * - `draft`: 共有した版が未公開のため、限定共有のページに表示する
 * - `published`: 共有した版が公開されたため、公開ページ（`path`）に転送する
 */
export type SharedPost =
  | { type: 'draft'; draft: SharedDraft }
  | { type: 'published'; path: string };


/**
 * 版に対して発行した、有効期限内の共有リンクを取得する。
 *
 * @param postId - 投稿ID
 * @param identifier - 版の識別子
 * @param executor - クエリを実行するオブジェクト
 * @returns 共有リンク。有効なものがない場合は `null`
 */
export async function selectActiveShareLink(
  postId: number,
  identifier: number,
  executor: Executor = db,
): Promise<ShareLink | null> {
  const link = await executor
    .select({ token: postShareLinksTable.token, expiresAt: postShareLinksTable.expiresAt })
    .from(postShareLinksTable)
    .where(and(
      eq(postShareLinksTable.postId, postId),
      eq(postShareLinksTable.postIdentifier, identifier),
      gt(postShareLinksTable.expiresAt, new Date()),
    ))
    .limit(1)
    .then((result) => result.at(0));
  return link ?? null;
}


/**
 * 公開中の記事の、公開ページのパスを取得する。
 *
 * @param postId - 投稿ID
 * @returns パス。公開されていない場合は `null`
 */
async function selectPublicPostPath(postId: number): Promise<string | null> {
  const post = await db
    .select({ slug: publishedPostsView.slug, publishedAt: publishedPostsView.publishedAt })
    .from(publishedPostsView)
    .where(eq(publishedPostsView.id, postId))
    .then((result) => result.at(0));
  return post?.publishedAt ? `/posts/${getFiscalYear(post.publishedAt)}/${post.slug}` : null;
}


/**
 * 共有リンクのトークンから、参照先の記事を取得する。
 *
 * 記事を非公開に設定している場合は、共有リンクでも表示しない。
 *
 * @param token - トークン
 * @returns 参照先の記事。リンクが無効な場合や、表示できない場合は `null`
 */
export async function findSharedPost(token: string): Promise<SharedPost | null> {
  if (!isShareToken(token)) {
    return null;
  }
  const row = await db
    .select({
      postId: postContentsTable.postId,
      title: postContentsTable.title,
      description: postContentsTable.description,
      content: postContentsTable.content,
      publishedAt: postContentsTable.publishedAt,
      updatedAt: postContentsTable.updatedAt,
      expiresAt: postShareLinksTable.expiresAt,
      authorName: usersTable.name,
      authorDisplayName: usersTable.displayName,
    })
    .from(postShareLinksTable)
    .innerJoin(postContentsTable, and(
      eq(postContentsTable.postId, postShareLinksTable.postId),
      eq(postContentsTable.identifier, postShareLinksTable.postIdentifier),
    ))
    .innerJoin(postsTable, eq(postsTable.id, postContentsTable.postId))
    .innerJoin(usersTable, eq(usersTable.id, postsTable.authorId))
    .where(and(eq(postShareLinksTable.token, token), eq(postsTable.isPrivate, false)))
    .limit(1)
    .then((result) => result.at(0));
  if (!row) {
    return null;
  }

  // 公開後は誰でも閲覧できるため、有効期限が過ぎていても公開ページに転送する
  if (row.publishedAt) {
    const path = await selectPublicPostPath(row.postId);
    return path ? { type: 'published', path } : null;
  }
  if (row.expiresAt <= new Date()) {
    return null;
  }

  const tags = await db
    .select({ name: tagsTable.name, slug: tagsTable.slug })
    .from(postTagsTable)
    .innerJoin(tagsTable, eq(postTagsTable.tagId, tagsTable.id))
    .where(eq(postTagsTable.postId, row.postId))
    .orderBy(asc(tagsTable.name));
  return {
    type: 'draft',
    draft: {
      title: row.title,
      description: row.description,
      content: row.content,
      authorName: row.authorDisplayName || row.authorName,
      tags,
      updatedAt: row.updatedAt,
    },
  };
}
