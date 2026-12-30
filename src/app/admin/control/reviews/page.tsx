// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import Link from 'next/link';

import { ORGANIZATION_ERROR, requirePermission } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { loadOrganization } from '@/lib/organization';
import { formatDateTime } from '@/utils/date';
import { selectActiveReviews } from '@/utils/post-review';

import { ReviewProgress, ReviewStatusBadge } from './_components/review-status';

import type { JSX } from 'react';
import type { ReviewListItem } from '@/utils/post-review';

export const dynamic = 'force-dynamic';


/**
 * 依頼の一覧。
 *
 * @param properties - プロパティ
 * @returns 依頼の一覧
 */
function ReviewList({ title, reviews }: { title: string; reviews: ReviewListItem[] }): JSX.Element {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">{title}</h2>
      {reviews.length === 0 ? (
        <p className="text-sm text-gray-400">ありません。</p>
      ) : (
        <ul className="divide-y divide-gray-700 rounded-lg border border-gray-700">
          {reviews.map((review) => (
            <li key={review.id} className="flex flex-col gap-2 p-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Link
                  href={`/admin/control/reviews/${review.id}`}
                  className="min-w-0 text-lg font-medium break-words text-emerald-300 hover:underline"
                >
                  {review.postTitle}
                </Link>
                <ReviewStatusBadge status={review.status} />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-400">
                <span>{review.authorName}</span>
                <span>{review.divisionName ?? '組織運営'}</span>
                <time dateTime={review.requestedAt.toISOString()}>{formatDateTime(review.requestedAt)}</time>
                <ReviewProgress route={review.route} stage={review.stage} status={review.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}


/**
 * レビューの一覧ページ。審査中の記事と、承認済みでまだ公開されていない記事を表示する。
 *
 * @returns レビューの一覧
 */
export default async function ReviewListPage(): Promise<JSX.Element> {
  const account = await requirePermission('member');
  const organization = await loadOrganization().catch((e: unknown) => {
    logger.error({ err: e }, 'Failed to load organization from LDAP');
    return null;
  });
  const reviews = await selectActiveReviews(account.memberId, organization);

  return (
    <div className="mx-auto flex flex-col gap-8 px-4 py-12">
      <h1 className="text-2xl">レビュー</h1>
      {!organization && <p role="alert" className="text-red-300">{ORGANIZATION_ERROR}</p>}
      <ReviewList title="あなたの承認待ち" reviews={reviews.filter(({ canApprove }) => canApprove)} />
      <ReviewList title="その他" reviews={reviews.filter(({ canApprove }) => !canApprove)} />
    </div>
  );
}
