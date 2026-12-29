import { and, asc, desc, eq, isNotNull, isNull } from 'drizzle-orm';

import { postContentsTable, postsTable } from '@/db/schema';
import { getFiscalYear } from '@/utils/date';

import type { db } from '@/lib/drizzle';


/**
 * トランザクション内でクエリを実行するオブジェクト。
 */
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];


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
 * 版を公開する。公開日時を設定し、公開予約は解除する。
 *
 * 記事の URL の年度は初回の公開日時で決まるため、公開年度は初回の公開時に確定させ、更新の公開では変更しない。
 * 呼び出す前に、`lockPost` で投稿をロックすること。
 *
 * @param tx - トランザクション
 * @param postId - 投稿ID
 * @param identifier - 版の識別子
 * @param publishedAt - 公開日時（公開予約の時刻に公開する場合は、その時刻）
 * @returns 記事の公開年度と、初回の公開かどうか
 */
export async function publishPostVersion(
  tx: Transaction,
  postId: number,
  identifier: number,
  publishedAt: Date,
): Promise<{ year: number; isFirstPublication: boolean }> {
  const firstPublishedAt = await getFirstPublishedAt(tx, postId);
  const post = await tx
    .select({ year: postsTable.year })
    .from(postsTable)
    .where(eq(postsTable.id, postId))
    .limit(1)
    .then((rows) => rows.at(0));

  await tx
    .update(postContentsTable)
    .set({ publishedAt, scheduledPublishAt: null })
    .where(and(eq(postContentsTable.postId, postId), eq(postContentsTable.identifier, identifier)));

  if (post?.year === null) {
    const year = getFiscalYear(firstPublishedAt ?? publishedAt);
    await tx
      .update(postsTable)
      .set({ year })
      .where(and(eq(postsTable.id, postId), isNull(postsTable.year)));
    return { year, isFirstPublication: firstPublishedAt === null };
  }
  return { year: post?.year ?? getFiscalYear(publishedAt), isFirstPublication: firstPublishedAt === null };
}
