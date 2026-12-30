// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import Link from 'next/link';

import { ChevronDown } from 'lucide-react';

import type { JSX, ReactNode } from 'react';


/**
 * はじめから表示する件数。残りは、開いたときに表示する。
 */
const INITIAL_COUNT = 5;


/**
 * 一覧の1件分。全体が `href` へのリンクになる。
 *
 * @param properties - プロパティ
 * @returns 一覧の1件分
 */
export function Item({ href, title, badges, children }: {
  href: string;
  title: string;
  /** タイトルの横に表示するバッジ */
  badges?: ReactNode;
  /** タイトルの下に表示する補足 */
  children?: ReactNode;
}): JSX.Element {
  return (
    <li
      className={
        'group relative flex flex-col gap-1.5 px-4 py-3 transition-colors hover:bg-gray-800/40 '
        + 'has-[a:focus-visible]:bg-gray-800/40 has-[a:focus-visible]:outline-2 '
        + 'has-[a:focus-visible]:-outline-offset-2 has-[a:focus-visible]:outline-emerald-500'
      }
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {/* 全体をクリックできるよう、リンクの当たり判定を広げる */}
        <Link
          href={href}
          className={
            'min-w-0 font-medium break-words text-gray-100 group-hover:text-emerald-300 focus:outline-none '
            + 'after:absolute after:inset-0'
          }
        >
          {title.trim() || <span className="text-gray-400">タイトル未設定</span>}
        </Link>
        {badges}
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-400">{children}</div>
      )}
    </li>
  );
}


/**
 * 一覧。件数が多い場合は、残りを折りたたむ。
 *
 * @param properties - プロパティ
 * @returns 一覧
 */
export function ItemList({ items }: { items: JSX.Element[] }): JSX.Element {
  const restItems = items.slice(INITIAL_COUNT);
  return (
    <div className="min-w-0 divide-y divide-gray-800">
      <ul className="divide-y divide-gray-800">{items.slice(0, INITIAL_COUNT)}</ul>
      {restItems.length > 0 && (
        <details className="group/rest">
          <summary
            className={
              'flex cursor-pointer list-none items-center gap-1.5 px-4 py-3 text-sm text-emerald-300 '
              + 'hover:bg-gray-800/40 focus-visible:outline-2 focus-visible:-outline-offset-2 '
              + 'focus-visible:outline-emerald-500 [&::-webkit-details-marker]:hidden'
            }
          >
            <ChevronDown className="h-4 w-4 group-open/rest:rotate-180" aria-hidden />
            ほか{restItems.length}件
          </summary>
          <ul className="divide-y divide-gray-800 border-t border-gray-800">{restItems}</ul>
        </details>
      )}
    </div>
  );
}
