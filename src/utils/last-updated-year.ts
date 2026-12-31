// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { connection } from 'next/server';

import { and, eq, max } from 'drizzle-orm';

import { achievementsTable, faqsTable, postContentsTable, postsTable } from '@/db/schema';
import { db } from '@/lib/drizzle';
import { logger } from '@/lib/logger';
import { getJstYear } from '@/utils/date';


/**
 * コンテンツの最終更新年をキャッシュする期間（ms）。
 */
const CACHE_DURATION = 60 * 60 * 1000;


/**
 * コンテンツの最終更新年のキャッシュ（同時のリクエストでも取得が1回で済むよう、Promise のまま保存する）。
 */
let cache: { year: Promise<number>; expiresAt: number } | null = null;


/**
 * 公開中の記事・実績・Q&Aの最終更新年（日本標準時）を取得する。
 *
 * @returns 最終更新年（コンテンツがない場合は `0`）
 */
async function selectContentUpdatedYear(): Promise<number> {
  const results = await Promise.all([
    // 下書きの版は公開日時が `null` のため、集計に含まれない
    db.select({ updatedAt: max(postContentsTable.publishedAt) })
      .from(postContentsTable)
      .innerJoin(postsTable, eq(postContentsTable.postId, postsTable.id))
      .where(and(eq(postsTable.isPrivate, false), eq(postContentsTable.isPrivate, false))),
    db.select({ updatedAt: max(achievementsTable.updatedAt) }).from(achievementsTable),
    db.select({ updatedAt: max(faqsTable.updatedAt) }).from(faqsTable).where(eq(faqsTable.isPrivate, false)),
  ]);
  return Math.max(0, ...results.flat().flatMap(({ updatedAt }) => (updatedAt ? [getJstYear(updatedAt)] : [])));
}


/**
 * コンテンツの最終更新年を、キャッシュを使用して返す。取得に失敗した場合はキャッシュせず、次の呼び出しで取得し直す。
 *
 * @returns 最終更新年（コンテンツがない場合は `0`）
 */
async function getContentUpdatedYear(): Promise<number> {
  if (!cache || cache.expiresAt <= Date.now()) {
    cache = { year: selectContentUpdatedYear(), expiresAt: Date.now() + CACHE_DURATION };
  }
  const current = cache;
  try {
    return await current.year;
  } catch (e) {
    if (cache === current) {
      cache = null;
    }
    throw e;
  }
}


/**
 * サイトの最終更新年（日本標準時）を返す。
 *
 * ビルド時に埋め込んだ最終コミットの年と、公開中の記事・実績・Q&Aの最終更新年のうち、最も新しいものとする。
 * コンテンツの更新は、最大で `CACHE_DURATION` だけ遅れて反映される。
 *
 * @returns 最終更新年
 */
export async function getLastUpdatedYear(): Promise<number> {
  // ビルド時にはデータベースに接続できないため、静的なページでもリクエスト時に取得する
  await connection();

  const lastCommitYear = Number(process.env.LAST_COMMIT_YEAR);
  try {
    return Math.max(lastCommitYear, await getContentUpdatedYear());
  } catch (e) {
    // フッターのためにページ全体を表示できなくなることを避ける
    logger.error({ err: e }, 'Failed to get the last updated year of contents');
    return lastCommitYear;
  }
}
