'use client';

import { useState } from 'react';

import type { JSX } from 'react';
import type { ReviewOptions, ReviewSubmission } from '@/utils/review';


/**
 * レビューを依頼するときの入力欄。
 *
 * @param properties - プロパティ
 * @returns 入力欄
 */
export default function ReviewRequestForm({
  options,
  hasUnsavedChanges,
  onSubmit,
  onCancel,
}: {
  options: ReviewOptions;
  /** エディタに保存されていない変更があるかどうか */
  hasUnsavedChanges: boolean;
  onSubmit: (submission: ReviewSubmission) => void;
  onCancel: () => void;
}): JSX.Element {
  const [isOrganizational, setIsOrganizational] = useState(false);
  const [divisionDn, setDivisionDn] = useState(options.defaultDivisionDn ?? '');

  return (
    <form
      className="flex flex-col gap-3 text-sm"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(isOrganizational
          ? { route: 'organizational', divisionDn: null }
          : { route: 'ordinary', divisionDn });
      }}
    >
      {hasUnsavedChanges && <p className="text-amber-300">未保存の変更は、保存してから依頼されます。</p>}
      {options.canBeOrganizational && (
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={isOrganizational}
            onChange={(event) => setIsOrganizational(event.target.checked)}
            className="h-4 w-4 accent-emerald-500"
          />
          組織運営に関する記事
        </label>
      )}
      {!isOrganizational && (
        <label className="flex flex-col gap-1">
          <span className="text-gray-300">担当課</span>
          <select
            required
            value={divisionDn}
            onChange={(event) => setDivisionDn(event.target.value)}
            className={
              'rounded border border-gray-600 bg-gray-900 px-3 py-2 text-gray-100 '
              + 'focus:outline-none focus:ring-2 focus:ring-emerald-500'
            }
          >
            <option value="" disabled>選択してください</option>
            {options.divisions.map(({ dn, name, hasReviewer }) => (
              <option key={dn} value={dn} disabled={!hasReviewer}>
                {name}{!hasReviewer && '（課長・代理が不在）'}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded bg-gray-600 px-4 py-2 hover:bg-gray-500">
          キャンセル
        </button>
        <button type="submit" className="rounded bg-emerald-600 px-4 py-2 text-white hover:bg-emerald-700">
          依頼する
        </button>
      </div>
    </form>
  );
}
