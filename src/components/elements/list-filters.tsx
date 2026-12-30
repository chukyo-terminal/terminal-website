// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useEffect, useRef } from 'react';

import { Search, X } from 'lucide-react';

import type { JSX, ReactNode } from 'react';


/**
 * 絞り込み・並び順の選択肢。
 */
type FilterOption<T extends string> = {
  value: T;
  label: string;
};


/**
 * 件数付きの、絞り込みの切り替えボタン。
 *
 * @param properties - プロパティ
 * @returns ボタンの一覧
 */
export function FilterChips<T extends string>({ label, options, value, counts, isScrollable = false, onChange }: {
  /** 読み上げ用の名前 */
  label: string;
  options: readonly (FilterOption<T> & { icon?: ReactNode })[];
  value: T;
  /** 選択肢ごとの件数（読み込み中など、まだわからない場合は `null`） */
  counts: Readonly<Record<T, number>> | null;
  /** 狭い画面で、折り返さずに横にスクロールさせるかどうか */
  isScrollable?: boolean;
  onChange: (value: T) => void;
}): JSX.Element {
  return (
    <div
      role="group"
      aria-label={label}
      className={
        isScrollable
          ? '-mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0 '
            + '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
          : 'flex flex-wrap gap-1'
      }
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(option.value)}
            className={
              'inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors '
              + (isSelected
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                : 'border-gray-700 text-gray-400 hover:border-gray-500 hover:text-gray-200')
            }
          >
            {option.icon}
            {option.label}
            {counts && (
              <span
                className={
                  'rounded-full px-1.5 text-xs tabular-nums '
                  + (isSelected ? 'bg-emerald-500/25 text-emerald-100' : 'bg-gray-800 text-gray-400')
                }
              >
                {counts[option.value]}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}


/**
 * キーワードの検索欄。
 *
 * @param properties - プロパティ
 * @returns 検索欄
 */
export function SearchInput({
  value,
  placeholder,
  label = 'キーワードで検索',
  hasShortcut = false,
  isClearable = true,
  className = '',
  onChange,
}: {
  value: string;
  placeholder: string;
  /** 読み上げ用の名前 */
  label?: string;
  /** 「/」キーで検索欄に移動できるようにするかどうか */
  hasShortcut?: boolean;
  /** Escape キーか消去ボタンで、入力を消去できるようにするかどうか */
  isClearable?: boolean;
  className?: string;
  onChange: (value: string) => void;
}): JSX.Element {
  const inputReference = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!hasShortcut) {
      return;
    }
    const listener = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      const isTyping = target?.closest('input, textarea, select, [contenteditable="true"]');
      if (event.key === '/' && !isTyping && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        inputReference.current?.focus();
      }
    };
    globalThis.addEventListener('keydown', listener);
    return () => globalThis.removeEventListener('keydown', listener);
  }, [hasShortcut]);

  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-500"
        aria-hidden
      />
      <input
        ref={inputReference}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (isClearable && event.key === 'Escape' && value !== '') {
            event.preventDefault();
            onChange('');
          }
        }}
        placeholder={placeholder}
        aria-label={label}
        className={
          'w-full rounded border border-gray-600 bg-gray-900 py-2 pl-9 text-sm text-gray-200 '
          + 'placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 '
          + (isClearable ? '[&::-webkit-search-cancel-button]:hidden ' : '')
          + `${hasShortcut ? 'pr-16' : (isClearable ? 'pr-10' : 'pr-3')} ${className}`
        }
      />
      <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center">
        {isClearable && value !== '' && (
          <button
            type="button"
            aria-label="キーワードを消去"
            onClick={() => {
              onChange('');
              inputReference.current?.focus();
            }}
            className="rounded p-1 text-gray-400 hover:bg-gray-700 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
        {value === '' && hasShortcut && (
          <kbd
            title="「/」キーで検索欄に移動"
            className="hidden rounded border border-gray-600 px-1.5 font-mono text-xs text-gray-500 sm:inline"
          >
            /
          </kbd>
        )}
      </div>
    </div>
  );
}


/**
 * 絞り込み・並び順のセレクトボックス。
 *
 * @param properties - プロパティ
 * @returns セレクトボックス
 */
export function FilterSelect<T extends string>({ label, options, value, className = '', onChange }: {
  /** 読み上げ用の名前 */
  label: string;
  options: readonly FilterOption<T>[];
  value: T;
  className?: string;
  onChange: (value: T) => void;
}): JSX.Element {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value as T)}
      className={
        'w-full rounded border border-gray-600 bg-gray-900 px-3 py-2 text-sm text-gray-200 '
        + `focus:outline-none focus:ring-2 focus:ring-emerald-500 ${className}`
      }
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
  );
}


/**
 * 表示している件数。絞り込んでいる場合は、条件を解除するボタンも表示する。
 *
 * @param properties - プロパティ
 * @returns 件数の要素
 */
export function ResultCount({ total, visible, unit = '件', isFiltered, onClear }: {
  /** 絞り込む前の件数 */
  total: number;
  /** 表示している件数 */
  visible: number;
  unit?: string;
  isFiltered: boolean;
  /** 絞り込みの条件を解除する */
  onClear: () => void;
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm text-gray-400" aria-live="polite">
      <span>{isFiltered ? `${total}${unit}中 ${visible}${unit}を表示` : `${visible}${unit}`}</span>
      {isFiltered && (
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 hover:underline"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
          条件をクリア
        </button>
      )}
    </div>
  );
}
