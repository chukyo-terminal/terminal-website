// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { CircleAlert, LoaderCircle, RotateCw, X } from 'lucide-react';
import ReactModal from 'react-modal';

import type { LucideIcon } from 'lucide-react';
import type { JSX, ReactNode } from 'react';


/**
 * 画面のほぼ全体を使うダイアログ。表示するときにのみ描画する。
 *
 * @param properties - プロパティ
 * @returns ダイアログ
 */
export default function FullScreenDialog({ label, isWide = false, onRequestClose, children }: {
  /** 読み上げ用の名前 */
  label: string;
  /** 広い画面で、左右の余白を狭くするかどうか */
  isWide?: boolean;
  onRequestClose: () => void;
  children: ReactNode;
}): JSX.Element {
  return (
    <ReactModal
      isOpen
      onRequestClose={onRequestClose}
      contentLabel={label}
      className={
        'fixed inset-2 flex flex-col overflow-hidden rounded-lg bg-gray-800 shadow-lg outline-none '
        + `sm:inset-6 lg:inset-y-10 ${isWide ? 'lg:inset-x-12' : 'lg:inset-x-16'}`
      }
      overlayClassName="fixed inset-0 z-[100] bg-[rgba(55,65,81,0.8)]"
      ariaHideApp={false}
    >
      {children}
    </ReactModal>
  );
}


/**
 * ダイアログの見出しと、閉じるボタン。
 *
 * @param properties - プロパティ
 * @returns 見出しの要素
 */
export function DialogHeader({
  icon: Icon,
  title,
  description,
  align = 'center',
  closeLabel = '閉じる',
  onClose,
}: {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  /** アイコンと閉じるボタンの縦の位置（既定は `'center'`） */
  align?: 'start' | 'center';
  /** 閉じるボタンの、読み上げ用の名前 */
  closeLabel?: string;
  onClose: () => void;
}): JSX.Element {
  return (
    <div
      className={
        `flex ${align === 'start' ? 'items-start' : 'items-center'} gap-3 border-b border-gray-700 px-4 py-3`
      }
    >
      <Icon className={`h-5 w-5 shrink-0 text-emerald-400 ${align === 'start' ? 'mt-1' : ''}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-lg font-bold" title={description ? undefined : title}>{title}</h2>
        {description && <p className="text-xs text-gray-400">{description}</p>}
      </div>
      <button
        type="button"
        aria-label={closeLabel}
        onClick={onClose}
        className="rounded p-1 text-gray-400 hover:bg-gray-700 hover:text-white"
      >
        <X className="h-5 w-5" aria-hidden />
      </button>
    </div>
  );
}


/**
 * ダイアログの内容を読み込んでいる間の表示。
 *
 * @param properties - プロパティ
 * @returns 表示の要素
 */
export function DialogLoading({ children }: { children: ReactNode }): JSX.Element {
  return (
    <div className="flex flex-1 items-center justify-center gap-2 text-sm text-gray-400" role="status">
      <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden />
      {children}
    </div>
  );
}


/**
 * ダイアログの内容を読み込めなかった場合の表示。
 *
 * @param properties - プロパティ
 * @returns 表示の要素
 */
export function DialogLoadError({ message, onReload }: { message: string; onReload: () => void }): JSX.Element {
  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm">
      <CircleAlert className="h-8 w-8 text-red-400" aria-hidden />
      <p className="text-red-200">{message}</p>
      <button
        type="button"
        onClick={onReload}
        className="inline-flex items-center gap-1.5 rounded border border-gray-600 px-3 py-1.5 hover:bg-gray-700"
      >
        <RotateCw className="h-4 w-4" aria-hidden />
        再読み込み
      </button>
    </div>
  );
}
