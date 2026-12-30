// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { and, asc, desc, eq, inArray, isNull, lte } from 'drizzle-orm';

import {
  postContentsTable, postReviewActionsTable, postReviewRequestsTable, postsTable, usersTable,
} from '@/db/schema';
import { db } from '@/lib/drizzle';
import { selectCommentCounts } from '@/utils/post-feedback-queries';
import { getScheduledPublishInterval } from '@/utils/scheduled-publish';

import { selectContactList } from '../contact/_lib/contact-queries';

import type { ReviewSummary } from '@/utils/review';
import type { ContactListItem } from '../contact/_lib/contact';


/**
 * 公開予約の時刻を過ぎてから、公開されていないことを知らせるまでの最短の時間（ms）。
 */
const MIN_OVERDUE_DELAY = 5 * 60 * 1000;


/**
 * 自分の記事のうち、最新の版が公開されていないもの。
 */
export type UnpublishedPost = {
  id: number;
  title: string;
  updatedAt: Date;
  scheduledPublishAt: Date | null;
  /** 過去の版が公開されているかどうか */
  hasPublishedVersion: boolean;
  /** 最新の版に対する最新の依頼（依頼していない場合は `null`） */
  review: Omit<ReviewSummary, 'id' | 'divisionName'> | null;
};


/**
 * 公開予約の時刻を過ぎても公開されていない記事。
 */
export type OverduePost = {
  id: number;
  title: string;
  authorName: string;
  scheduledPublishAt: Date;
};


/**
 * 返信していないコメントがある記事。
 */
export type UnrepliedPost = {
  id: number;
  title: string;
  unrepliedCount: number;
};


/**
 * 執筆者の記事のうち、最新の版が公開されていないものを、レビューの状況を付けて取得する。
 *
 * @param authorId - 執筆者のユーザーID
 * @returns 更新が新しい順に並べた記事
 */
export async function selectUnpublishedPosts(authorId: number): Promise<UnpublishedPost[]> {
  const versions = await db
    .select({
      postId: postContentsTable.postId,
      identifier: postContentsTable.identifier,
      title: postContentsTable.title,
      publishedAt: postContentsTable.publishedAt,
      scheduledPublishAt: postContentsTable.scheduledPublishAt,
      updatedAt: postContentsTable.updatedAt,
    })
    .from(postContentsTable)
    .innerJoin(postsTable, eq(postContentsTable.postId, postsTable.id))
    .where(eq(postsTable.authorId, authorId))
    .orderBy(desc(postContentsTable.identifier));
  const publishedPostIds = new Set(versions.filter(({ publishedAt }) => publishedAt).map(({ postId }) => postId));
  // 公開されていない版は、記事ごとに最新の1件だけ
  const drafts = versions.filter(({ publishedAt }) => !publishedAt);
  if (drafts.length === 0) {
    return [];
  }

  const requests = await db
    .selectDistinctOn([postReviewRequestsTable.postId], {
      postId: postReviewRequestsTable.postId,
      route: postReviewRequestsTable.route,
      stage: postReviewRequestsTable.stage,
      status: postReviewRequestsTable.status,
      rejecterName: postReviewActionsTable.userName,
      rejectionComment: postReviewActionsTable.comment,
    })
    .from(postReviewRequestsTable)
    .leftJoin(postReviewActionsTable, and(
      eq(postReviewActionsTable.requestId, postReviewRequestsTable.id),
      eq(postReviewActionsTable.action, 'rejected'),
    ))
    // 識別子はすべての記事を通じて一意
    .where(inArray(postReviewRequestsTable.postIdentifier, drafts.map(({ identifier }) => identifier)))
    .orderBy(asc(postReviewRequestsTable.postId), desc(postReviewRequestsTable.id));
  const requestsByPost = new Map(requests.map((request) => [request.postId, request]));

  return drafts
    .map((draft): UnpublishedPost => {
      const request = requestsByPost.get(draft.postId);
      return {
        id: draft.postId,
        title: draft.title,
        updatedAt: draft.updatedAt,
        scheduledPublishAt: draft.scheduledPublishAt,
        hasPublishedVersion: publishedPostIds.has(draft.postId),
        review: request
          ? {
            route: request.route,
            stage: request.stage,
            status: request.status,
            rejection: request.rejecterName === null
              ? null
              : { userName: request.rejecterName, comment: request.rejectionComment ?? '' },
          }
          : null,
      };
    })
    .toSorted((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
}


/**
 * 公開予約の時刻を過ぎても公開されていない記事を取得する。
 *
 * 予約は一定の間隔で確認して公開するため、確認が2回行われるまでの遅れは含めない。
 *
 * @param now - 基準日時
 * @param authorId - 執筆者のユーザーID（省略した場合はすべての記事）
 * @returns 予約の時刻が古い順に並べた記事
 */
export async function selectOverduePosts(now: Date, authorId?: number): Promise<OverduePost[]> {
  const delay = Math.max(MIN_OVERDUE_DELAY, getScheduledPublishInterval() * 2);
  const rows = await db
    .select({
      id: postContentsTable.postId,
      title: postContentsTable.title,
      scheduledPublishAt: postContentsTable.scheduledPublishAt,
      authorName: usersTable.name,
      authorDisplayName: usersTable.displayName,
    })
    .from(postContentsTable)
    .innerJoin(postsTable, eq(postContentsTable.postId, postsTable.id))
    .innerJoin(usersTable, eq(postsTable.authorId, usersTable.id))
    .where(and(
      isNull(postContentsTable.publishedAt),
      lte(postContentsTable.scheduledPublishAt, new Date(now.getTime() - delay)),
      authorId === undefined ? undefined : eq(postsTable.authorId, authorId),
    ))
    .orderBy(asc(postContentsTable.scheduledPublishAt));
  return rows.flatMap(({ id, title, scheduledPublishAt, authorName, authorDisplayName }) => (
    scheduledPublishAt ? [{ id, title, scheduledPublishAt, authorName: authorDisplayName || authorName }] : []
  ));
}


/**
 * 返信していないコメントがある記事を取得する。
 *
 * @returns 返信していないコメントが多い順に並べた記事
 */
export async function selectUnrepliedPosts(): Promise<UnrepliedPost[]> {
  const commentCounts = await selectCommentCounts();
  const counts = commentCounts.filter(({ unrepliedCount }) => unrepliedCount > 0);
  if (counts.length === 0) {
    return [];
  }
  const contents = await db
    .selectDistinctOn([postContentsTable.postId], { postId: postContentsTable.postId, title: postContentsTable.title })
    .from(postContentsTable)
    .where(inArray(postContentsTable.postId, counts.map(({ postId }) => postId)))
    .orderBy(asc(postContentsTable.postId), desc(postContentsTable.identifier));
  const titles = new Map(contents.map(({ postId, title }) => [postId, title]));
  return counts
    .map(({ postId, unrepliedCount }) => ({ id: postId, title: titles.get(postId) ?? '', unrepliedCount }))
    .toSorted((a, b) => b.unrepliedCount - a.unrepliedCount || b.id - a.id);
}


/**
 * 返信が必要なお問い合わせを取得する。
 *
 * @param userId - ログインしているユーザーのID
 * @returns 自分の担当、担当者なし、ほかの人の担当の順に、それぞれ待たせている時間が長い順に並べたお問い合わせ
 */
export async function selectContactsToReply(userId: number): Promise<ContactListItem[]> {
  const getPriority = ({ assignee }: ContactListItem): number => {
    if (assignee === null) {
      return 1;
    }
    return assignee.id === userId ? 0 : 2;
  };
  const contacts = await selectContactList();
  return contacts
    .filter(({ needsReply }) => needsReply)
    .toSorted((a, b) => (
      getPriority(a) - getPriority(b) || a.lastActivityAt.getTime() - b.lastActivityAt.getTime()
    ));
}
