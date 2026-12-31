// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import type { JSX, ReactNode } from 'react';


/**
 * ラベル付きの入力欄。
 *
 * @param properties - プロパティ
 * @returns 入力欄
 */
export default function Field({
  label,
  htmlFor,
  aside,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  /** ラベルの右側に表示する補足 */
  aside?: ReactNode;
  error?: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-medium text-gray-300">{label}</label>
        {aside}
      </div>
      {children}
      {error && <p id={`${htmlFor}-error`} className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
