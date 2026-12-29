'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { MAX_REVIEW_COMMENT_LENGTH } from '@/utils/review';

import type { JSX } from 'react';
import type { ReviewAction } from '@/utils/review';
import type { ActionResult } from '@/types';


/**
 * レビューの入力欄。コメントは誰でも残せ、承認・差し戻しのボタンは権限がある場合にだけ表示する。
 *
 * @param properties - プロパティ
 * @returns レビューの入力欄
 */
export default function ReviewForm({
  canApprove,
  canReject,
  onSubmit,
}: {
  canApprove: boolean;
  canReject: boolean;
  onSubmit: (action: ReviewAction, comment: string) => Promise<ActionResult>;
}): JSX.Element {
  const router = useRouter();
  const [comment, setComment] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * 操作を送信する。
   *
   * @param action - 操作
   */
  async function submit(action: ReviewAction): Promise<void> {
    if (action !== 'approved' && comment.trim() === '') {
      setError('コメントを入力してください。');
      return;
    }
    setError(null);
    setIsBusy(true);
    try {
      const result = await onSubmit(action, comment);
      if (result.ok) {
        setComment('');
      } else {
        setError(result.error);
      }
      router.refresh();
    } catch (e) {
      console.error('Failed to submit review:', e);
      setError('送信できませんでした。通信状況を確認してください。');
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-gray-300">コメント{canReject && '（差し戻す場合は必須）'}</span>
        <textarea
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          rows={3}
          maxLength={MAX_REVIEW_COMMENT_LENGTH}
          disabled={isBusy}
          className={
            'rounded border border-gray-600 bg-gray-900 px-3 py-2 text-gray-100 '
            + 'focus:outline-none focus:ring-2 focus:ring-emerald-500'
          }
        />
      </label>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2 text-sm">
        <button
          type="button"
          onClick={() => submit('commented')}
          disabled={isBusy}
          className="rounded border border-gray-600 px-4 py-2 enabled:hover:bg-gray-800 disabled:opacity-50"
        >
          コメントする
        </button>
        {canReject && (
          <button
            type="button"
            onClick={() => submit('rejected')}
            disabled={isBusy}
            className={
              'rounded border border-red-500/60 px-4 py-2 text-red-200 enabled:hover:bg-red-950 disabled:opacity-50'
            }
          >
            差し戻す
          </button>
        )}
        {canApprove && (
          <button
            type="button"
            onClick={() => submit('approved')}
            disabled={isBusy}
            className={
              'rounded bg-emerald-600 px-4 py-2 font-medium text-white enabled:hover:bg-emerald-700 disabled:opacity-50'
            }
          >
            承認する
          </button>
        )}
      </div>
    </div>
  );
}
