// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import type { JSX, ReactNode } from 'react';


/**
 * 状態を表すバッジ。
 *
 * @param properties - プロパティ（`className` で配色を指定する）
 * @returns バッジ
 */
export default function Badge({ className, size = 'md', title, children }: {
  className: string;
  /** 大きさ（既定は `'md'`） */
  size?: 'sm' | 'md';
  title?: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <span
      title={title}
      className={
        'inline-flex shrink-0 items-center gap-1 rounded-full border py-0.5 whitespace-nowrap '
        + `${size === 'sm' ? 'px-2 text-[11px] leading-none' : 'px-2.5 text-xs'} ${className}`
      }
    >
      {children}
    </span>
  );
}
