import { Check } from 'lucide-react';

import { REVIEW_STAGES, REVIEW_STAGE_LABELS, REVIEW_STATUS_BADGES } from '@/utils/review';

import type { JSX } from 'react';
import type { ReviewRoute, ReviewStage, ReviewStatus } from '@/utils/review';


/**
 * レビューの状態を表すバッジ。
 *
 * @param properties - プロパティ
 * @returns バッジ
 */
export function ReviewStatusBadge({ status }: { status: ReviewStatus }): JSX.Element {
  const { label, className } = REVIEW_STATUS_BADGES[status];
  return (
    <span
      className={
        `inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs whitespace-nowrap ${className}`
      }
    >
      {label}
    </span>
  );
}


/**
 * レビューの段階と、どこまで承認されたかの表示。
 *
 * @param properties - プロパティ
 * @returns 段階の一覧
 */
export function ReviewProgress({
  route,
  stage,
  status,
}: {
  route: ReviewRoute;
  stage: ReviewStage;
  status: ReviewStatus;
}): JSX.Element {
  const stages = REVIEW_STAGES[route];
  const approvedCount = status === 'approved' ? stages.length : stages.indexOf(stage);
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      {stages.map((item, index) => {
        const isApproved = index < approvedCount;
        const isCurrent = status === 'pending' && item === stage;
        return (
          <li key={item} aria-current={isCurrent ? 'step' : undefined} className="inline-flex items-center gap-2">
            {index > 0 && <span className="text-gray-600" aria-hidden>→</span>}
            <span
              className={
                'inline-flex items-center gap-1 '
                + (isApproved ? 'text-emerald-300' : (isCurrent ? 'font-medium text-amber-200' : 'text-gray-500'))
              }
            >
              {isApproved && <Check className="h-4 w-4" aria-label="承認済み" />}
              {REVIEW_STAGE_LABELS[item]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
