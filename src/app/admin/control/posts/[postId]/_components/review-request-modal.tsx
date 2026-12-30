// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useState } from 'react';

import FormModal from '@/components/elements/form-modal';
import { INPUT_CLASS_NAME } from '@/styles/class-names';

import type { JSX } from 'react';
import type { ReviewOptions, ReviewSubmission } from '@/utils/review';


/**
 * レビューを依頼するモーダル。
 *
 * @param properties - プロパティ
 * @returns モーダルの要素
 */
export default function ReviewRequestModal({
  options,
  hasUnsavedChanges,
  onSubmit,
  onClose,
}: {
  options: ReviewOptions;
  /** エディタに保存されていない変更があるかどうか */
  hasUnsavedChanges: boolean;
  onSubmit: (submission: ReviewSubmission) => void;
  onClose: () => void;
}): JSX.Element {
  const [isOrganizational, setIsOrganizational] = useState(false);
  const [divisionDn, setDivisionDn] = useState(options.defaultDivisionDn ?? '');

  return (
    <FormModal
      title="レビューの依頼"
      submitLabel="依頼する"
      tone="create"
      isSubmitting={false}
      error={null}
      noValidate={false}
      onSubmit={() => onSubmit(isOrganizational
        ? { route: 'organizational', divisionDn: null }
        : { route: 'ordinary', divisionDn })}
      onClose={onClose}
    >
      <div className="flex flex-col gap-3 text-sm">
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
              className={INPUT_CLASS_NAME}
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
      </div>
    </FormModal>
  );
}
