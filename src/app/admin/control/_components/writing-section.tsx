import Link from 'next/link';

import { PostStatusBadge, ScheduledBadge } from '../posts/_components/post-status-badge';
import { ReviewProgress, ReviewStatusBadge } from '../reviews/_components/review-status';
import { formatDateTime, formatRelativeTime } from '../posts/_lib/date-format';
import { Item, ItemList } from './item-list';

import type { JSX } from 'react';
import type { UnpublishedPost } from '../_lib/dashboard-queries';


/**
 * 自分が執筆中の記事（公開していない内容がある記事）の一覧。
 *
 * @param properties - プロパティ
 * @returns 執筆中の記事の一覧
 */
export default function WritingSection({ posts, userId, now }: {
  posts: UnpublishedPost[];
  /** ログインしているユーザーのID */
  userId: number;
  /** 相対時刻の基準日時 */
  now: Date;
}): JSX.Element {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-medium">執筆中の記事</h2>
        <Link href={`/admin/control/posts?author=${userId}`} className="text-sm text-emerald-300 hover:underline">
          自分の投稿一覧
        </Link>
      </div>
      {posts.length === 0 ? (
        <p className="text-sm text-gray-400">ありません。</p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-700">
          <ItemList
            items={posts.map(({ id, title, updatedAt, scheduledPublishAt, hasPublishedVersion, review }) => (
              <Item
                key={id}
                href={`/admin/control/posts/${id}`}
                title={title}
                badges={(
                  <>
                    <PostStatusBadge status={hasPublishedVersion ? 'published-with-draft' : 'draft'} />
                    {review && <ReviewStatusBadge status={review.status} />}
                    {scheduledPublishAt && <ScheduledBadge scheduledAt={scheduledPublishAt} />}
                  </>
                )}
              >
                <span>
                  更新{' '}
                  <time dateTime={updatedAt.toISOString()} title={formatDateTime(updatedAt)}>
                    {formatRelativeTime(updatedAt, now)}
                  </time>
                </span>
                {review?.status === 'pending' && (
                  <ReviewProgress route={review.route} stage={review.stage} status={review.status} />
                )}
              </Item>
            ))}
          />
        </div>
      )}
    </section>
  );
}
