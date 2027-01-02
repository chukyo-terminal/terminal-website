// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

import { and, asc, desc, eq, isNotNull, isNull } from 'drizzle-orm';

import { postContentsTable, postReviewRequestsTable, postsTable, usersTable } from '@/db/schema';
import { getFiscalYear } from '@/utils/date';

import type { db } from '@/lib/drizzle';
import type { PublishedPost } from '@/utils/post-notification';


/**
 * トランザクション内でクエリを実行するオブジェクト。
 */
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];


/**
 * 承認されていない版を公開しようとした場合のエラー。`message` は利用者にそのまま表示する。
 */
export class ReviewRequiredError extends Error {
  constructor() {
    super('レビューで承認されていないため、公開できません。');
  }
}


/**
 * 投稿の行をロックして取得する。
 *
 * 投稿・版・レビューを変更する処理は、同時に実行されても矛盾しないよう、必ず最初にこの関数でロックすること
 * （ロックする順番を揃えて、デッドロックも防ぐ）。訪問者の評価やコメントの追加は妨げない。
 *
 * @param tx - トランザクション
 * @param postId - 投稿ID
 * @returns 投稿。存在しない場合は `undefined`
 */
export async function lockPost(tx: Transaction, postId: number) {
  return await tx
    .select()
    .from(postsTable)
    .where(eq(postsTable.id, postId))
    .for('no key update')
    .then((rows) => rows.at(0));
}


/**
 * 投稿の最新の版（内容）を取得する。
 *
 * 取得した内容をもとに変更する場合は、先に `lockPost` でロックすること。
 *
 * @param executor - クエリを実行するオブジェクト
 * @param postId - 投稿ID
 * @returns 最新の版。存在しない場合は `undefined`
 */
export async function selectLatestPostContent(executor: Pick<Transaction, 'select'>, postId: number) {
  return await executor
    .select()
    .from(postContentsTable)
    .where(eq(postContentsTable.postId, postId))
    .orderBy(desc(postContentsTable.identifier))
    .limit(1)
    .then((rows) => rows.at(0));
}


/**
 * 投稿が初めて公開された日時を取得する。
 *
 * @param executor - クエリを実行するオブジェクト
 * @param postId - 投稿ID
 * @returns 初めて公開された日時。未公開の場合は `null`
 */
export async function getFirstPublishedAt(executor: Pick<Transaction, 'select'>, postId: number): Promise<Date | null> {
  const result = await executor
    .select({ publishedAt: postContentsTable.publishedAt })
    .from(postContentsTable)
    .where(and(eq(postContentsTable.postId, postId), isNotNull(postContentsTable.publishedAt)))
    .orderBy(asc(postContentsTable.identifier))
    .limit(1)
    .then((rows) => rows.at(0));
  return result?.publishedAt ?? null;
}


/**
 * 版が、レビューのすべての段階で承認されているかどうかを判定する。
 *
 * @param executor - クエリを実行するオブジェクト
 * @param postId - 投稿ID
 * @param identifier - 版の識別子
 * @returns 承認されている場合は `true`
 */
export async function isVersionApproved(
  executor: Pick<Transaction, 'select'>,
  postId: number,
  identifier: number,
): Promise<boolean> {
  const approvedRequests = await executor
    .select({ id: postReviewRequestsTable.id })
    .from(postReviewRequestsTable)
    .where(and(
      eq(postReviewRequestsTable.postId, postId),
      eq(postReviewRequestsTable.postIdentifier, identifier),
      eq(postReviewRequestsTable.status, 'approved'),
    ))
    .limit(1);
  return approvedRequests.length > 0;
}


/**
 * 版を公開する。公開日時を設定し、公開予約は解除する。
 *
 * 記事を公開する処理は、承認されていない内容が公開されないよう、必ずこの関数を通すこと。
 * 記事の URL の年度は初回の公開日時で決まるため、公開年度は初回の公開時に確定させ、更新の公開では変更しない。
 * 呼び出す前に、`lockPost` で投稿をロックすること。
 * 公開が確定した後に、`announcement` を `announcePostPublication` で告知すること。
 *
 * @param tx - トランザクション
 * @param postId - 投稿ID
 * @param identifier - 版の識別子
 * @param publishedAt - 公開日時（公開予約の時刻に公開する場合は、その時刻）
 * @returns 記事の公開年度、初回の公開かどうか、公開を告知する記事（更新の公開や、非公開に設定した記事の場合は `null`）
 * @throws 版が承認されていない場合（`ReviewRequiredError`）
 */
export async function publishPostVersion(
  tx: Transaction,
  postId: number,
  identifier: number,
  publishedAt: Date,
): Promise<{ year: number; isFirstPublication: boolean; announcement: PublishedPost | null }> {
  if (!(await isVersionApproved(tx, postId, identifier))) {
    throw new ReviewRequiredError();
  }
  const firstPublishedAt = await getFirstPublishedAt(tx, postId);
  const isFirstPublication = firstPublishedAt === null;
  const [post] = await tx
    .select({
      year: postsTable.year,
      slug: postsTable.slug,
      isPrivate: postsTable.isPrivate,
      isVersionPrivate: postContentsTable.isPrivate,
      title: postContentsTable.title,
      description: postContentsTable.description,
      authorName: usersTable.name,
      authorDisplayName: usersTable.displayName,
      authorTwitterUsername: usersTable.twitterUsername,
    })
    .from(postsTable)
    .innerJoin(usersTable, eq(postsTable.authorId, usersTable.id))
    .innerJoin(postContentsTable, eq(postsTable.id, postContentsTable.postId))
    .where(and(eq(postsTable.id, postId), eq(postContentsTable.identifier, identifier)));

  await tx
    .update(postContentsTable)
    .set({ publishedAt, scheduledPublishAt: null })
    .where(and(eq(postContentsTable.postId, postId), eq(postContentsTable.identifier, identifier)));

  const year = post.year ?? getFiscalYear(firstPublishedAt ?? publishedAt);
  if (post.year === null) {
    await tx
      .update(postsTable)
      .set({ year })
      .where(and(eq(postsTable.id, postId), isNull(postsTable.year)));
  }
  return {
    year,
    isFirstPublication,
    announcement: isFirstPublication && !post.isPrivate && !post.isVersionPrivate
      ? {
        title: post.title,
        description: post.description,
        slug: post.slug,
        year,
        authorName: post.authorDisplayName || post.authorName,
        authorTwitterUsername: post.authorTwitterUsername,
        publishedAt,
      }
      : null,
  };
}
