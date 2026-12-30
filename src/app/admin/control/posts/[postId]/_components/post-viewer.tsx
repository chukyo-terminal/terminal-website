import Link from 'next/link';

import { ArrowLeft } from 'lucide-react';

import { ReviewStatusBadge } from '../../../reviews/_components/review-status';
import { PostStatusBadge, PrivateBadge, ScheduledBadge } from '../../_components/post-status-badge';

import MarkdownPreview from './markdown-preview';

import type { JSX } from 'react';
import type { ReviewSummary } from '@/utils/review';
import type { PostFormValues, PostStatus } from '../_lib/post-form';


/**
 * 記事の閲覧画面。記事を編集できない人に、最新の版の内容を表示する。
 *
 * @param properties - プロパティ
 * @returns 記事の閲覧画面
 */
export default function PostViewer({
  values,
  author,
  status,
  firstPublishedAt,
  scheduledPublishAt,
  review,
}: {
  values: PostFormValues;
  /** 著者の表示名 */
  author: string;
  status: PostStatus;
  firstPublishedAt: Date | null;
  scheduledPublishAt: Date | null;
  /** 最新の版に対するレビュー（依頼していない場合や、公開済みの場合は `null`） */
  review: ReviewSummary | null;
}): JSX.Element {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link
          href="/admin/control/posts"
          className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-emerald-400"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          投稿一覧
        </Link>
        <PostStatusBadge status={status} />
        {values.isPrivate && <PrivateBadge />}
        {scheduledPublishAt && <ScheduledBadge scheduledAt={scheduledPublishAt} />}
        <span className="font-mono text-sm break-all text-gray-500">{values.slug}</span>
        {review && (
          <Link
            href={`/admin/control/reviews/${review.id}`}
            className="inline-flex items-center gap-2 text-sm text-emerald-400 hover:underline sm:ml-auto"
          >
            <ReviewStatusBadge status={review.status} />
            レビューを開く
          </Link>
        )}
      </div>
      {values.description && <p className="text-gray-300">{values.description}</p>}
      <MarkdownPreview
        title={values.title}
        author={author}
        publishedAt={firstPublishedAt}
        tags={values.tags}
        content={values.content}
        isActive
        className="rounded-lg border border-gray-700 bg-gray-900"
      />
    </div>
  );
}
