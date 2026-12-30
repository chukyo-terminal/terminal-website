// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { Info, TriangleAlert } from 'lucide-react';

import type { LucideIcon } from 'lucide-react';
import type { JSX, ReactNode } from 'react';


/**
 * 種類ごとの配色。
 */
const TONE_CLASS_NAMES = {
  info: 'border-gray-600 bg-gray-900/60 text-gray-300',
  warning: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  danger: 'border-red-500/40 bg-red-500/10 text-red-200',
} as const;


/**
 * 操作の前に知らせておく補足や注意。
 *
 * @param properties - プロパティ
 * @returns 補足の要素
 */
export default function Callout({ tone, icon, size = 'sm', children }: {
  tone: keyof typeof TONE_CLASS_NAMES;
  /** アイコン（省略した場合は、種類に応じたもの） */
  icon?: LucideIcon;
  /** 文字の大きさ（既定は `'sm'`） */
  size?: 'xs' | 'sm';
  children: ReactNode;
}): JSX.Element {
  const Icon = icon ?? (tone === 'info' ? Info : TriangleAlert);
  return (
    <div
      className={
        `flex gap-2 rounded border px-3 py-2 ${size === 'xs' ? 'text-xs' : 'text-sm'} ${TONE_CLASS_NAMES[tone]}`
      }
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0 space-y-1">{children}</div>
    </div>
  );
}
