// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { ExternalLink } from 'lucide-react';

import type { JSX, ReactNode } from 'react';


/**
 * 新しいタブで開くリンク。
 *
 * @param properties - プロパティ
 * @returns リンク
 */
export default function NewTabLink({ href, size = 'md', children }: {
  href: string;
  /** 大きさ（既定は `'md'`）。`'sm'` は、文章に添える場合に使う */
  size?: 'sm' | 'md';
  children: ReactNode;
}): JSX.Element {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={
        'inline-flex w-fit items-center gap-1 text-sm text-emerald-400 hover:underline '
        + (size === 'sm' ? 'hover:text-emerald-300' : '')
      }
    >
      {children}
      <ExternalLink className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden />
    </a>
  );
}
