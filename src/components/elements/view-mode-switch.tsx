// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { Columns2, Eye, PenLine } from 'lucide-react';

import type { LucideIcon } from 'lucide-react';
import type { JSX } from 'react';


/**
 * 表示モード（`edit`: エディタのみ、`split`: エディタとプレビューを並べて表示、`preview`: プレビューのみ）。
 */
export type ViewMode = 'edit' | 'split' | 'preview';


/**
 * 表示モードの切り替えボタン。
 */
const VIEW_MODE_ITEMS: readonly { mode: ViewMode; label: string; icon: LucideIcon; displayClassName: string }[] = [
  { mode: 'edit', label: 'エディタのみ表示', icon: PenLine, displayClassName: 'inline-flex' },
  // 画面幅が狭い場合は並べて表示できないため、ボタンを表示しない
  { mode: 'split', label: 'エディタとプレビューを並べて表示', icon: Columns2, displayClassName: 'hidden md:inline-flex' },
  { mode: 'preview', label: 'プレビューのみ表示', icon: Eye, displayClassName: 'inline-flex' },
];


/**
 * ツールバーのボタン。
 *
 * @param properties - プロパティ
 * @returns ボタン
 */
export function ToolbarButton({
  label,
  icon: Icon,
  onClick,
  disabled = false,
  isPressed,
  displayClassName = 'inline-flex',
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  disabled?: boolean;
  /** 切り替えボタンの場合の状態 */
  isPressed?: boolean;
  /** 表示方法（`display`）を指定するクラス */
  displayClassName?: string;
}): JSX.Element {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={isPressed}
      disabled={disabled}
      // エディタのフォーカスと選択範囲を維持するため、クリックでフォーカスを移さない
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={
        `${displayClassName} h-8 w-8 shrink-0 items-center justify-center rounded transition-colors `
        + 'disabled:cursor-not-allowed disabled:opacity-40 '
        + (isPressed
          ? 'bg-emerald-500/20 text-emerald-300'
          : 'text-gray-300 enabled:hover:bg-gray-700 enabled:hover:text-white')
      }
    >
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  );
}


/**
 * エディタとプレビューの、表示モードの切り替え。
 *
 * @param properties - プロパティ
 * @returns 切り替えボタン
 */
export function ViewModeSwitch({ viewMode, onChange }: {
  viewMode: ViewMode;
  onChange: (mode: ViewMode) => void;
}): JSX.Element {
  return (
    <div role="group" aria-label="表示モード" className="flex gap-0.5 rounded-md bg-gray-900/60 p-0.5">
      {VIEW_MODE_ITEMS.map((item) => (
        <ToolbarButton
          key={item.mode}
          label={item.label}
          icon={item.icon}
          isPressed={viewMode === item.mode}
          displayClassName={item.displayClassName}
          onClick={() => onChange(item.mode)}
        />
      ))}
    </div>
  );
}
