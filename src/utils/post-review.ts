// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

import { and, asc, desc, eq, inArray, isNull, or } from 'drizzle-orm';

import {
  postContentsTable, postReviewActionsTable, postReviewRequestsTable, postTagsTable, postsTable, tagsTable, usersTable,
} from '@/db/schema';
import { db } from '@/lib/drizzle';
import { ORGANIZATION_ERROR } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { loadOrganization } from '@/lib/organization';
import { getRejecterIds, getReviewerIds, planReview } from '@/lib/review-routing';
import { lockPost, selectLatestPostContent } from '@/utils/post-publish';
import { notifyReviewRequest } from '@/utils/review-notification';
import { MAX_REVIEW_COMMENT_LENGTH, REVIEW_STAGES } from '@/utils/review';

import type { SQL } from 'drizzle-orm';
import type { Account } from '@/lib/account';
import type { Organization } from '@/lib/organization';
import type { ReviewTarget } from '@/lib/review-routing';
import type { ReviewAction, ReviewStage, ReviewStatus, ReviewSubmission, ReviewSummary } from '@/utils/review';


/**
 * トランザクション内でクエリを実行するオブジェクト。
 */
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];


/**
 * レビューの操作を中断し、利用者にメッセージを表示するためのエラー。
 */
export class PostReviewError extends Error {}


/**
 * レビューの操作の入力内容。
 */
export type ReviewInput = {
  action: ReviewAction;
  /** 画面に表示していた段階（承認する場合に、画面を開いた後に段階が進んでいないかを確かめる） */
  stage: ReviewStage;
  comment: string;
};


/**
 * 依頼に対する権限。
 */
type ReviewCapabilities = {
  canApprove: boolean;
  canReject: boolean;
  /** 現在の段階で承認できる人の会員ID（審査中でない場合は空の配列） */
  reviewerIds: string[];
};


/**
 * レビューの一覧に表示する依頼。
 */
export type ReviewListItem = {
  id: number;
  postTitle: string;
  authorName: string;
  divisionName: string | null;
  route: ReviewSummary['route'];
  stage: ReviewStage;
  status: ReviewStatus;
  requestedAt: Date;
  /** ログインしているユーザーが、現在の段階で承認できるかどうか */
  canApprove: boolean;
};


/**
 * レビューの操作の権限を判定するため、最新の組織の情報を読み込む。
 *
 * @returns 組織
 * @throws 組織の情報を LDAP から取得できない場合（`PostReviewError`）
 */
async function loadLatestOrganization(): Promise<Organization> {
  try {
    return await loadOrganization({ isFresh: true });
  } catch (e) {
    logger.error({ err: e }, 'Failed to load organization from LDAP');
    throw new PostReviewError(ORGANIZATION_ERROR);
  }
}


/**
 * 依頼に、権限の判定に必要な情報（執筆者の会員IDと、承認した人の会員ID）を付けて取得する。
 *
 * @param executor - クエリを実行するオブジェクト
 * @param condition - 依頼の条件
 * @returns 依頼の古い順に並べた依頼
 */
async function selectRequests(executor: Pick<Transaction, 'select'>, condition: SQL | undefined) {
  const requests = await executor
    .select({
      id: postReviewRequestsTable.id,
      postId: postReviewRequestsTable.postId,
      postIdentifier: postReviewRequestsTable.postIdentifier,
      route: postReviewRequestsTable.route,
      divisionDn: postReviewRequestsTable.divisionDn,
      divisionName: postReviewRequestsTable.divisionName,
      stage: postReviewRequestsTable.stage,
      status: postReviewRequestsTable.status,
      requestedAt: postReviewRequestsTable.createdAt,
      postTitle: postContentsTable.title,
      publishedAt: postContentsTable.publishedAt,
      authorId: usersTable.memberId,
      authorName: usersTable.name,
    })
    .from(postReviewRequestsTable)
    .innerJoin(postContentsTable, and(
      eq(postReviewRequestsTable.postId, postContentsTable.postId),
      eq(postReviewRequestsTable.postIdentifier, postContentsTable.identifier),
    ))
    .innerJoin(postsTable, eq(postReviewRequestsTable.postId, postsTable.id))
    .innerJoin(usersTable, eq(postsTable.authorId, usersTable.id))
    .where(condition)
    .orderBy(asc(postReviewRequestsTable.id));
  const approvals = requests.length === 0
    ? []
    : await executor
      .select({ requestId: postReviewActionsTable.requestId, memberId: usersTable.memberId })
      .from(postReviewActionsTable)
      .innerJoin(usersTable, eq(postReviewActionsTable.userId, usersTable.id))
      .where(and(
        inArray(postReviewActionsTable.requestId, requests.map(({ id }) => id)),
        eq(postReviewActionsTable.action, 'approved'),
      ));
  return requests.map((request) => ({
    ...request,
    approverIds: approvals
      .filter(({ requestId }) => requestId === request.id)
      .map(({ memberId }) => memberId)
      .filter((memberId) => memberId !== null),
  }));
}


/**
 * 依頼に対する、ユーザーの権限を判定する。
 *
 * - 承認: 審査中で、現在の段階の承認者であること
 * - 差し戻し: 承認できること。または、会長・法務かその代理であること（承認済みでも、公開されるまでは差し戻せる）
 *
 * @param organization - 組織
 * @param request - 依頼
 * @param memberId - ユーザーの会員ID
 * @returns 権限
 */
function getCapabilities(
  organization: Organization,
  request: ReviewTarget & { status: ReviewStatus; publishedAt: Date | null },
  memberId: string | null,
): ReviewCapabilities {
  const reviewerIds = request.status === 'pending' ? getReviewerIds(organization, request) : [];
  const canApprove = memberId !== null && reviewerIds.includes(memberId);
  const isRejectable = request.status === 'pending' || (request.status === 'approved' && request.publishedAt === null);
  return {
    canApprove,
    canReject: canApprove
      || (isRejectable && memberId !== null && getRejecterIds(organization, request.authorId).includes(memberId)),
    reviewerIds,
  };
}


/**
 * 版に対する、審査中か承認済みの依頼を終了する。
 *
 * @param tx - トランザクション
 * @param postId - 投稿ID
 * @param identifier - 版の識別子
 * @param status - 終了した後の状態
 * @returns 終了した依頼があった場合は `true`
 */
async function closeActiveReview(
  tx: Transaction,
  postId: number,
  identifier: number,
  status: 'withdrawn' | 'invalidated',
): Promise<boolean> {
  const closed = await tx
    .update(postReviewRequestsTable)
    .set({ status })
    .where(and(
      eq(postReviewRequestsTable.postId, postId),
      eq(postReviewRequestsTable.postIdentifier, identifier),
      inArray(postReviewRequestsTable.status, ['pending', 'approved']),
    ))
    .returning({ id: postReviewRequestsTable.id });
  return closed.length > 0;
}


/**
 * 版の公開予約を取り消す。
 *
 * @param tx - トランザクション
 * @param postId - 投稿ID
 * @param identifier - 版の識別子
 */
async function cancelSchedule(tx: Transaction, postId: number, identifier: number): Promise<void> {
  await tx
    .update(postContentsTable)
    .set({ scheduledPublishAt: null })
    .where(and(eq(postContentsTable.postId, postId), eq(postContentsTable.identifier, identifier)));
}


/**
 * 版の内容が変更されたため、その版に対する審査中か承認済みの依頼を無効にする。
 *
 * 呼び出す前に、`lockPost` で投稿をロックすること。
 *
 * @param tx - トランザクション
 * @param postId - 投稿ID
 * @param identifier - 版の識別子
 * @returns 無効にした依頼があった場合は `true`
 */
export async function invalidateReview(tx: Transaction, postId: number, identifier: number): Promise<boolean> {
  return await closeActiveReview(tx, postId, identifier, 'invalidated');
}


/**
 * 記事の最新の版のレビューを依頼し、最初の段階で承認できる人に Discord で通知する。
 *
 * @param postId - 投稿ID
 * @param account - 依頼するユーザー
 * @param submission - 依頼するときに選んだ内容
 * @throws 依頼できない場合（`PostReviewError`）
 */
export async function requestReview(postId: number, account: Account, submission: ReviewSubmission): Promise<void> {
  const organization = await loadLatestOrganization();
  const request = await db.transaction(async (tx) => {
    const post = await lockPost(tx, postId);
    const latest = await selectLatestPostContent(tx, postId);
    if (!post || !latest) {
      throw new PostReviewError('投稿が見つかりませんでした。');
    }
    if (latest.publishedAt) {
      throw new PostReviewError('公開されていない変更はありません。');
    }
    const activeRequests = await tx
      .select({ id: postReviewRequestsTable.id })
      .from(postReviewRequestsTable)
      .where(and(
        eq(postReviewRequestsTable.postId, postId),
        eq(postReviewRequestsTable.postIdentifier, latest.identifier),
        inArray(postReviewRequestsTable.status, ['pending', 'approved']),
      ));
    if (activeRequests.length > 0) {
      throw new PostReviewError('既にレビューを依頼しています。画面を再読み込みしてください。');
    }
    const [author] = await tx
      .select({ memberId: usersTable.memberId, name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, post.authorId));
    const plan = planReview(organization, author.memberId, submission);
    if (!plan.ok) {
      throw new PostReviewError(plan.error);
    }
    const stage = REVIEW_STAGES[plan.route][0];
    const divisionDn = plan.division?.dn ?? null;
    const divisionName = plan.division?.name ?? null;
    const [{ id }] = await tx
      .insert(postReviewRequestsTable)
      .values({
        postId,
        postIdentifier: latest.identifier,
        requestedBy: account.id,
        route: plan.route,
        divisionDn,
        divisionName,
        stage,
      })
      .returning({ id: postReviewRequestsTable.id });
    return {
      id,
      postTitle: latest.title,
      authorName: author.name,
      divisionName,
      stage,
      reviewerIds: getReviewerIds(organization, { stage, divisionDn, authorId: author.memberId, approverIds: [] }),
    };
  });
  // 依頼が確定してから通知する
  await notifyReviewRequest(organization, request);
}


/**
 * 記事の最新の版に対する依頼を取り下げる。公開予約も取り消す。
 *
 * @param postId - 投稿ID
 * @throws 取り下げられる依頼がない場合（`PostReviewError`）
 */
export async function withdrawReview(postId: number): Promise<void> {
  await db.transaction(async (tx) => {
    await lockPost(tx, postId);
    const latest = await selectLatestPostContent(tx, postId);
    if (!latest || latest.publishedAt || !(await closeActiveReview(tx, postId, latest.identifier, 'withdrawn'))) {
      throw new PostReviewError('取り下げられる依頼がありません。画面を再読み込みしてください。');
    }
    await cancelSchedule(tx, postId, latest.identifier);
  });
}


/**
 * 依頼に対して、承認・差し戻し・コメントを行う。
 *
 * 承認すると次の段階に進み、その段階で承認できる人に Discord で通知する。最後の段階なら承認済みになる。
 * コメントはログインしていれば誰でも残せ、承認には影響しない。
 *
 * @param requestId - 依頼ID
 * @param account - 操作するユーザー
 * @param input - 入力内容
 * @throws 操作できない場合（`PostReviewError`）
 */
export async function submitReview(requestId: number, account: Account, input: ReviewInput): Promise<void> {
  const { action, stage } = input;
  const comment = input.comment.trim() || null;
  if (comment === null && action !== 'approved') {
    throw new PostReviewError('コメントを入力してください。');
  }
  if (comment !== null && comment.length > MAX_REVIEW_COMMENT_LENGTH) {
    throw new PostReviewError(`コメントは${MAX_REVIEW_COMMENT_LENGTH}文字以内で入力してください。`);
  }
  // コメントは承認に影響しないため、LDAP を読めなくても残せるようにする
  const organization = action === 'commented' ? null : await loadLatestOrganization();

  const nextRequest = await db.transaction(async (tx) => {
    const [target] = await tx
      .select({ postId: postReviewRequestsTable.postId })
      .from(postReviewRequestsTable)
      .where(eq(postReviewRequestsTable.id, requestId));
    if (target) {
      await lockPost(tx, target.postId);
    }
    // ロックを待つ間に変更されている可能性があるため、ロックした後の状態で判定する
    const [request] = await selectRequests(tx, eq(postReviewRequestsTable.id, requestId));
    if (!request) {
      throw new PostReviewError('依頼が見つかりませんでした。');
    }

    if (organization) {
      if (request.publishedAt || (request.status !== 'pending' && request.status !== 'approved')) {
        throw new PostReviewError('この依頼は既に終了しています。画面を再読み込みしてください。');
      }
      const { canApprove, canReject } = getCapabilities(organization, request, account.memberId);
      if (action === 'approved' && request.status === 'approved') {
        throw new PostReviewError('この依頼は既に承認されています。画面を再読み込みしてください。');
      }
      // 続けて承認できる人が、確認していない次の段階まで承認しないようにする
      if (action === 'approved' && request.stage !== stage) {
        throw new PostReviewError('審査の段階が進んでいます。画面を再読み込みしてください。');
      }
      if (!(action === 'approved' ? canApprove : canReject)) {
        throw new PostReviewError('この依頼を審査する権限がありません。');
      }
    }

    await tx
      .insert(postReviewActionsTable)
      .values({ requestId, userId: account.id, userName: account.name, action, stage: request.stage, comment });
    if (action === 'rejected') {
      await tx
        .update(postReviewRequestsTable)
        .set({ status: 'rejected' })
        .where(eq(postReviewRequestsTable.id, requestId));
      await cancelSchedule(tx, request.postId, request.postIdentifier);
    } else if (action === 'approved') {
      const stages = REVIEW_STAGES[request.route];
      const nextStage = stages.at(stages.indexOf(request.stage) + 1);
      await tx
        .update(postReviewRequestsTable)
        .set(nextStage ? { stage: nextStage } : { status: 'approved' })
        .where(eq(postReviewRequestsTable.id, requestId));
      if (organization && nextStage) {
        const approverIds = [...request.approverIds, ...(account.memberId === null ? [] : [account.memberId])];
        return {
          ...request,
          stage: nextStage,
          reviewerIds: getReviewerIds(organization, { ...request, stage: nextStage, approverIds }),
        };
      }
    }
    return null;
  });
  // 承認が確定してから通知する
  if (organization && nextRequest) {
    await notifyReviewRequest(organization, nextRequest);
  }
}


/**
 * 版に対する最新の依頼の状況を取得する。
 *
 * @param postId - 投稿ID
 * @param identifier - 版の識別子
 * @returns 依頼の状況。依頼していない場合は `null`
 */
export async function selectReviewSummary(postId: number, identifier: number): Promise<ReviewSummary | null> {
  const [request] = await db
    .select({
      id: postReviewRequestsTable.id,
      route: postReviewRequestsTable.route,
      stage: postReviewRequestsTable.stage,
      status: postReviewRequestsTable.status,
      divisionName: postReviewRequestsTable.divisionName,
    })
    .from(postReviewRequestsTable)
    .where(and(eq(postReviewRequestsTable.postId, postId), eq(postReviewRequestsTable.postIdentifier, identifier)))
    .orderBy(desc(postReviewRequestsTable.id))
    .limit(1);
  if (!request) {
    return null;
  }
  const [rejection] = request.status === 'rejected'
    ? await db
      .select({ userName: postReviewActionsTable.userName, comment: postReviewActionsTable.comment })
      .from(postReviewActionsTable)
      .where(and(eq(postReviewActionsTable.requestId, request.id), eq(postReviewActionsTable.action, 'rejected')))
      .limit(1)
    : [];
  return { ...request, rejection: rejection ? { ...rejection, comment: rejection.comment ?? '' } : null };
}


/**
 * 審査中の依頼と、承認済みでまだ公開されていない依頼を取得する。
 *
 * @param memberId - ログインしているユーザーの会員ID
 * @param organization - 組織（読み込めなかった場合は `null`。どの依頼も承認できないものとして扱う）
 * @returns 依頼の古い順に並べた依頼
 */
export async function selectActiveReviews(
  memberId: string | null,
  organization: Organization | null,
): Promise<ReviewListItem[]> {
  const requests = await selectRequests(db, or(
    eq(postReviewRequestsTable.status, 'pending'),
    and(eq(postReviewRequestsTable.status, 'approved'), isNull(postContentsTable.publishedAt)),
  ));
  return requests.map((request) => ({
    id: request.id,
    postTitle: request.postTitle,
    authorName: request.authorName,
    divisionName: request.divisionName,
    route: request.route,
    stage: request.stage,
    status: request.status,
    requestedAt: request.requestedAt,
    canApprove: organization !== null && getCapabilities(organization, request, memberId).canApprove,
  }));
}


/**
 * 最新の版が審査中か承認済みの記事について、依頼の状態を取得する。
 *
 * @returns 投稿IDごとの依頼の状態
 */
export async function selectActiveReviewStatuses(): Promise<Map<number, ReviewStatus>> {
  const rows = await db
    .select({ postId: postReviewRequestsTable.postId, status: postReviewRequestsTable.status })
    .from(postReviewRequestsTable)
    .innerJoin(postContentsTable, and(
      eq(postReviewRequestsTable.postId, postContentsTable.postId),
      eq(postReviewRequestsTable.postIdentifier, postContentsTable.identifier),
    ))
    // 公開されていない版は、記事ごとに最新の1件だけ
    .where(and(
      inArray(postReviewRequestsTable.status, ['pending', 'approved']),
      isNull(postContentsTable.publishedAt),
    ));
  return new Map(rows.map(({ postId, status }) => [postId, status]));
}


/**
 * レビューの画面に表示する依頼の詳細を取得する。
 *
 * @param requestId - 依頼ID
 * @param memberId - ログインしているユーザーの会員ID
 * @param organization - 組織（読み込めなかった場合は `null`。承認も差し戻しもできないものとして扱う）
 * @returns 依頼の詳細。存在しない場合は `null`
 */
export async function selectReviewDetail(
  requestId: number,
  memberId: string | null,
  organization: Organization | null,
) {
  const [request] = await selectRequests(db, eq(postReviewRequestsTable.id, requestId));
  if (!request) {
    return null;
  }
  const [actions, versions, [post], tags] = await Promise.all([
    db
      .select({
        id: postReviewActionsTable.id,
        userName: postReviewActionsTable.userName,
        action: postReviewActionsTable.action,
        stage: postReviewActionsTable.stage,
        comment: postReviewActionsTable.comment,
        createdAt: postReviewActionsTable.createdAt,
      })
      .from(postReviewActionsTable)
      .where(eq(postReviewActionsTable.requestId, requestId))
      .orderBy(asc(postReviewActionsTable.id)),
    db
      .select({
        identifier: postContentsTable.identifier,
        title: postContentsTable.title,
        description: postContentsTable.description,
        content: postContentsTable.content,
        publishedAt: postContentsTable.publishedAt,
      })
      .from(postContentsTable)
      .where(eq(postContentsTable.postId, request.postId))
      .orderBy(desc(postContentsTable.identifier)),
    db
      .select({
        slug: postsTable.slug,
        isPrivate: postsTable.isPrivate,
        authorDisplayName: usersTable.displayName,
      })
      .from(postsTable)
      .innerJoin(usersTable, eq(postsTable.authorId, usersTable.id))
      .where(eq(postsTable.id, request.postId)),
    db
      .select({ name: tagsTable.name, slug: tagsTable.slug })
      .from(postTagsTable)
      .innerJoin(tagsTable, eq(postTagsTable.tagId, tagsTable.id))
      .where(eq(postTagsTable.postId, request.postId))
      .orderBy(asc(tagsTable.name)),
  ]);
  const capabilities = organization && getCapabilities(organization, request, memberId);
  return {
    ...request,
    ...post,
    tags,
    actions,
    version: versions.find(({ identifier }) => identifier === request.postIdentifier),
    /** 1つ前の版（初めて公開する記事の場合は `null`） */
    previousVersion: versions.find(({ identifier }) => identifier < request.postIdentifier) ?? null,
    canApprove: capabilities?.canApprove ?? false,
    canReject: capabilities?.canReject ?? false,
    /** 現在の段階で承認できる人の氏名（読み込めない場合は `null`） */
    reviewerNames: capabilities && organization
      ? capabilities.reviewerIds.map((id) => organization.memberNames.get(id) ?? id)
      : null,
  };
}
