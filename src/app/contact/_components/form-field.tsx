// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import type { JSX, ReactNode } from 'react';


/**
 * ラベル付きの入力欄。
 *
 * @param properties - プロパティ（`children` には、`htmlFor` と同じ ID の入力欄を指定する）
 * @returns 入力欄の要素
 */
export default function FormField({ label, htmlFor, isRequired = false, children }: {
  label: string;
  htmlFor: string;
  /** 必須であることを示す印を表示するかどうか */
  isRequired?: boolean;
  children: ReactNode;
}): JSX.Element {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-gray-300">
        {label}
        {isRequired && <span className="text-red-500"> *</span>}
      </label>
      {children}
    </div>
  );
}
