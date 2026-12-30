// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { X } from 'lucide-react';

import type { LucideIcon } from 'lucide-react';
import type { JSX, ReactNode } from 'react';


/**
 * 種類ごとの配色。
 */
const TYPE_CLASS_NAMES = {
  success: {
    tinted: 'border-emerald-500/40 bg-emerald-500/10',
    solid: 'border-emerald-500/50 bg-emerald-950',
    text: 'text-emerald-200',
    textWithIcon: 'text-emerald-100',
    icon: 'text-emerald-400',
  },
  error: {
    tinted: 'border-red-500/40 bg-red-500/10',
    solid: 'border-red-500/50 bg-red-950',
    text: 'text-red-200',
    textWithIcon: 'text-red-100',
    icon: 'text-red-400',
  },
} as const;


/**
 * 操作の結果の通知。
 *
 * @param properties - プロパティ
 * @returns 通知
 */
export default function Alert({
  type,
  icon: Icon,
  size = 'md',
  isSolid = false,
  isLive = true,
  closeLabel = '通知を閉じる',
  onClose,
  children,
}: {
  type: 'success' | 'error';
  icon?: LucideIcon;
  /** 余白と角丸の大きさ（既定は `'md'`） */
  size?: 'sm' | 'md';
  /** 背景を透過させないかどうか（ほかの要素に重ねて表示する場合） */
  isSolid?: boolean;
  /** 表示したときに読み上げさせるかどうか（`aria-live` を指定した要素の中に置く場合は `false`） */
  isLive?: boolean;
  /** 閉じるボタンの、読み上げ用の名前 */
  closeLabel?: string;
  /** 通知を閉じる（閉じられない場合は省略する） */
  onClose?: () => void;
  children: ReactNode;
}): JSX.Element {
  const classNames = TYPE_CLASS_NAMES[type];
  return (
    <div
      role={isLive ? (type === 'error' ? 'alert' : 'status') : undefined}
      className={
        `flex items-start border text-sm ${size === 'sm' ? 'gap-2 rounded px-3 py-2' : 'gap-3 rounded-lg px-4 py-3'} `
        + `${isSolid ? classNames.solid : classNames.tinted} ${Icon ? classNames.textWithIcon : classNames.text}`
      }
    >
      {Icon && <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${classNames.icon}`} aria-hidden />}
      <div className="min-w-0 flex-1 space-y-1">{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label={closeLabel} className="rounded p-0.5 hover:bg-white/10">
          <X className="h-4 w-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
