// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

import { and, asc, eq, isNull, lte } from 'drizzle-orm';

import { postContentsTable } from '@/db/schema';
import { db } from '@/lib/drizzle';
import { logger } from '@/lib/logger';
import { announcePostPublication } from '@/utils/post-announcement';
import {
  isVersionApproved, lockPost, publishPostVersion, selectLatestPostContent,
} from '@/utils/post-publish';


/**
 * 公開予約を確認する既定の間隔（秒）。
 */
const DEFAULT_CHECK_INTERVAL = 60;


/**
 * 公開予約の確認処理の状態（同時に複数の確認を行わないために使用する）。
 */
type SchedulerRuntime = {
  isRunning: boolean;
  timer: ReturnType<typeof setInterval> | null;
};


/**
 * `globalThis` に確認処理の状態を保存するキー。
 *
 * サーバーの起動時の処理（instrumentation）と Server Action は別々にバンドルされるため、`globalThis` で共有する。
 */
const RUNTIME_KEY = Symbol.for('terminal-website.scheduled-publish');


/**
 * 確認処理の状態を返す。
 *
 * @returns 確認処理の状態
 */
function getRuntime(): SchedulerRuntime {
  const store = globalThis as unknown as Record<symbol, SchedulerRuntime | undefined>;
  store[RUNTIME_KEY] ??= { isRunning: false, timer: null };
  return store[RUNTIME_KEY];
}


/**
 * 公開予約を確認する間隔（ms）を環境変数から読み取る。
 *
 * - `SCHEDULED_PUBLISH_INTERVAL`: 確認する間隔（秒。省略した場合は 60、`0` の場合は自動で確認しない）
 *
 * @returns 間隔（ms）。`0` の場合は自動で確認しない
 */
export function getScheduledPublishInterval(): number {
  const seconds = Number.parseInt(process.env.SCHEDULED_PUBLISH_INTERVAL ?? '', 10);
  return 1000 * (Number.isSafeInteger(seconds) && seconds >= 0 ? seconds : DEFAULT_CHECK_INTERVAL);
}


/**
 * 公開予約の日時を過ぎた版を公開する。
 *
 * 公開予約の時刻を公開日時として記録する（サーバーが停止していた場合も、起動後に公開する）。
 * 記事ごとに別のトランザクションで公開するため、公開できない記事（スラッグの重複など）があっても、ほかの記事は公開する。
 * 記事をロックしてから予約を確かめ直すため、複数のサーバーで同時に実行しても同じ版を二重に公開しない。
 *
 * @param now - 基準日時
 * @returns 公開した版の数
 */
export async function publishDueScheduledPosts(now: Date = new Date()): Promise<number> {
  const dueVersions = await db
    .select({ postId: postContentsTable.postId, identifier: postContentsTable.identifier })
    .from(postContentsTable)
    .where(and(isNull(postContentsTable.publishedAt), lte(postContentsTable.scheduledPublishAt, now)))
    .orderBy(asc(postContentsTable.scheduledPublishAt));

  let publishedCount = 0;
  for (const { postId, identifier } of dueVersions) {
    try {
      const publication = await db.transaction(async (tx) => {
        await lockPost(tx, postId);
        const latest = await selectLatestPostContent(tx, postId);
        // ロックを待つ間に、公開・予約の変更・予約の取り消しが行われた場合は何もしない
        if (latest?.identifier !== identifier || latest.publishedAt || !latest.scheduledPublishAt
          || latest.scheduledPublishAt > now) {
          return null;
        }
        if (!(await isVersionApproved(tx, postId, identifier))) {
          // 承認されていない内容は公開せず、確認のたびに失敗しないよう予約を取り消す
          await tx
            .update(postContentsTable)
            .set({ scheduledPublishAt: null })
            .where(and(eq(postContentsTable.postId, postId), eq(postContentsTable.identifier, identifier)));
          logger.warn(`Canceled the scheduled publication of post ${postId} because it is not approved.`);
          return null;
        }
        return await publishPostVersion(tx, postId, identifier, latest.scheduledPublishAt);
      });
      if (publication) {
        publishedCount++;
        // 公開が確定してから告知する
        if (publication.announcement) {
          await announcePostPublication(publication.announcement);
        }
      }
    } catch (e) {
      logger.error({ err: e }, `Failed to publish the scheduled version of post ${postId}`);
    }
  }
  return publishedCount;
}


/**
 * 公開予約の確認を1回行う。失敗した場合はログに記録し、次の確認で再試行する。
 *
 * @param runtime - 確認処理の状態
 */
async function checkOnce(runtime: SchedulerRuntime): Promise<void> {
  if (runtime.isRunning) {
    return;
  }
  runtime.isRunning = true;
  try {
    const count = await publishDueScheduledPosts();
    if (count > 0) {
      logger.info(`Published ${count} scheduled post version(s).`);
    }
  } catch (e) {
    logger.error({ err: e }, 'Failed to publish scheduled posts');
  } finally {
    runtime.isRunning = false;
  }
}


/**
 * 公開予約の自動確認を開始する（サーバーの起動時に1回だけ呼び出す）。
 *
 * 間隔が `0` の場合は開始しない（その場合、公開予約の時刻を過ぎても自動では公開されない）。
 */
export function startScheduledPublishing(): void {
  const interval = getScheduledPublishInterval();
  const runtime = getRuntime();
  if (interval === 0 || runtime.timer) {
    return;
  }
  void checkOnce(runtime);
  runtime.timer = setInterval(() => void checkOnce(runtime), interval);
}
