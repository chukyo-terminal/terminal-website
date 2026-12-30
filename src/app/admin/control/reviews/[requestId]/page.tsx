import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ArrowLeft } from 'lucide-react';

import ReviewForm from './_components/review-form';
import { FieldDiff, TextDiff } from '@/components/elements/text-diff';
import { ORGANIZATION_ERROR, getCurrentAccount, requirePermission } from '@/lib/auth';
import { loadOrganization } from '@/lib/organization';
import { PostReviewError, selectReviewDetail, submitReview } from '@/utils/post-review';
import { REVIEW_ACTION_LABELS, REVIEW_STAGE_LABELS, isActiveReviewStatus } from '@/utils/review';

import { ReviewProgress, ReviewStatusBadge } from '../_components/review-status';
import MarkdownPreview from '../../posts/[postId]/_components/markdown-preview';
import { PrivateBadge } from '../../posts/_components/post-status-badge';
import { formatDateTime } from '../../posts/_lib/date-format';

import type { JSX } from 'react';
import type { ReviewAction } from '@/utils/review';
import type { ActionResult } from '@/types';

export const dynamic = 'force-dynamic';


/**
 * 操作ごとの、履歴の見出しの配色。
 */
const ACTION_CLASS_NAMES: Readonly<Record<ReviewAction, string>> = {
  approved: 'text-emerald-300',
  rejected: 'text-red-300',
  commented: 'text-gray-300',
};


/**
 * レビューの詳細ページ。記事の内容と操作の履歴を表示し、コメント・承認・差し戻しができる。
 *
 * @param properties - プロパティ
 * @returns レビューの詳細
 */
export default async function ReviewDetailPage({
  params,
}: {
  params: Promise<{ requestId: string }>;
}): Promise<JSX.Element> {
  const account = await requirePermission('member');
  const { requestId: requestIdParameter } = await params;
  const requestId = Number(requestIdParameter);
  if (!/^\d+$/.test(requestIdParameter) || requestId > 2_147_483_647) {
    notFound();
  }
  const organization = await loadOrganization().catch((e: unknown) => {
    console.error('Failed to load organization from LDAP:', e);
    return null;
  });
  const review = await selectReviewDetail(requestId, account.memberId, organization);
  if (!review?.version) {
    notFound();
  }
  const { stage, version, previousVersion } = review;
  // 終了した依頼では、その後に内容が書き換えられている可能性があるため、内容を表示しない
  const isContentReviewed = isActiveReviewStatus(review.status);

  async function handleSubmit(action: ReviewAction, comment: string): Promise<ActionResult> {
    'use server';
    const currentAccount = await getCurrentAccount();
    if (!currentAccount) {
      return { ok: false, error: 'ログインしてください。' };
    }
    if (!Object.hasOwn(REVIEW_ACTION_LABELS, action) || typeof comment !== 'string') {
      return { ok: false, error: '入力内容が正しくありません。' };
    }
    try {
      await submitReview(requestId, currentAccount, { action, stage, comment });
      return { ok: true };
    } catch (e) {
      if (e instanceof PostReviewError) {
        return { ok: false, error: e.message };
      }
      console.error('Failed to submit review:', e);
      return { ok: false, error: '送信できませんでした。' };
    }
  }

  return (
    <div className="mx-auto flex flex-col gap-6 px-4 py-12">
      <div className="flex flex-col gap-3">
        <Link
          href="/admin/control/reviews"
          className="inline-flex items-center gap-1 self-start text-sm text-gray-400 hover:text-emerald-400"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          レビュー
        </Link>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="min-w-0 text-2xl break-words">{review.postTitle}</h1>
          <ReviewStatusBadge status={review.status} />
          {review.isPrivate && <PrivateBadge />}
          <Link
            href={`/admin/control/posts/${review.postId}`}
            className="text-sm text-emerald-400 hover:underline sm:ml-auto"
          >
            記事を開く
          </Link>
        </div>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
          <dt className="text-gray-500">執筆者</dt>
          <dd>{review.authorName}</dd>
          <dt className="text-gray-500">担当課</dt>
          <dd>{review.divisionName ?? '（組織運営に関する記事）'}</dd>
          <dt className="text-gray-500">依頼日時</dt>
          <dd><time dateTime={review.requestedAt.toISOString()}>{formatDateTime(review.requestedAt)}</time></dd>
          <dt className="text-gray-500">段階</dt>
          <dd><ReviewProgress route={review.route} stage={stage} status={review.status} /></dd>
          {review.status === 'pending' && review.reviewerNames && (
            <>
              <dt className="text-gray-500">承認できる人</dt>
              <dd>{review.reviewerNames.join('、') || '（いません）'}</dd>
            </>
          )}
        </dl>
        {!organization && <p role="alert" className="text-red-300">{ORGANIZATION_ERROR}</p>}
      </div>

      <section aria-label="レビューのコメント" className="flex flex-col gap-4 rounded-lg border border-gray-700 p-4">
        {review.actions.length > 0 && (
          <ul className="flex flex-col gap-3 text-sm">
            {review.actions.map((item) => (
              <li key={item.id} className="border-l-2 border-gray-700 pl-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-medium">{item.userName}</span>
                  <span className={ACTION_CLASS_NAMES[item.action]}>
                    {REVIEW_ACTION_LABELS[item.action]}
                    {item.action === 'approved' && `（${REVIEW_STAGE_LABELS[item.stage]}）`}
                  </span>
                  <time dateTime={item.createdAt.toISOString()} className="text-gray-500">
                    {formatDateTime(item.createdAt)}
                  </time>
                </div>
                {item.comment && <p className="mt-1 break-words whitespace-pre-line text-gray-200">{item.comment}</p>}
              </li>
            ))}
          </ul>
        )}
        <ReviewForm canApprove={review.canApprove} canReject={review.canReject} onSubmit={handleSubmit} />
      </section>

      {isContentReviewed && (
        <>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
            <dt className="text-gray-500">スラッグ</dt>
            <dd className="font-mono break-all">{review.slug}</dd>
            <dt className="text-gray-500">説明</dt>
            <dd className="break-words">{version.description ?? '（なし）'}</dd>
          </dl>
          {previousVersion && (
            <details open className="rounded-lg border border-gray-700 p-4">
              <summary className="cursor-pointer font-medium">変更点</summary>
              <div className="mt-4 flex flex-col gap-4">
                <FieldDiff label="タイトル" oldValue={previousVersion.title} newValue={version.title} />
                <FieldDiff label="説明" oldValue={previousVersion.description} newValue={version.description} />
                <TextDiff oldText={previousVersion.content} newText={version.content} />
              </div>
            </details>
          )}
          <MarkdownPreview
            title={version.title}
            author={review.authorDisplayName || review.authorName}
            publishedAt={version.publishedAt}
            tags={review.tags}
            content={version.content}
            isActive
            className="rounded-lg border border-gray-700 bg-gray-900"
          />
        </>
      )}
    </div>
  );
}
