// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { SearchX } from 'lucide-react';

import type { LucideIcon } from 'lucide-react';
import type { JSX, ReactNode } from 'react';


/**
 * 枠の共通クラス。
 */
const CONTAINER_CLASS_NAME = 'flex flex-col items-center rounded-lg border border-dashed border-gray-700 px-6 '
  + 'text-center';


/**
 * 一覧に表示するものが1件もない場合の表示。
 *
 * @param properties - プロパティ（`children` には、最初の1件を追加するボタンなどを指定する）
 * @returns 表示の要素
 */
export function EmptyState({ icon: Icon, title, description, isEvenlySpaced = false, children }: {
  icon: LucideIcon;
  title: string;
  description: string;
  /** 見出しと説明の間も、ほかと同じ間隔にするかどうか */
  isEvenlySpaced?: boolean;
  children?: ReactNode;
}): JSX.Element {
  return (
    <div className={`${CONTAINER_CLASS_NAME} ${isEvenlySpaced ? 'gap-3' : 'gap-4'} py-16`}>
      <Icon className="h-10 w-10 text-gray-600" aria-hidden />
      <div className={isEvenlySpaced ? 'space-y-3' : 'space-y-1'}>
        <p className="font-medium text-gray-200">{title}</p>
        <p className="text-sm text-gray-400">{description}</p>
      </div>
      {children}
    </div>
  );
}


/**
 * 絞り込みの条件に一致するものがない場合の表示。
 *
 * @param properties - プロパティ
 * @returns 表示の要素
 */
export function NoResults({ itemName, onClear }: {
  /** 一覧に表示しているものの名前 */
  itemName: string;
  /** 絞り込みの条件を解除する */
  onClear: () => void;
}): JSX.Element {
  return (
    <div className={`${CONTAINER_CLASS_NAME} gap-3 py-12`}>
      <SearchX className="h-8 w-8 text-gray-600" aria-hidden />
      <p className="text-gray-300">条件に一致する{itemName}はありません</p>
      <button
        type="button"
        onClick={onClear}
        className="text-sm text-emerald-400 hover:text-emerald-300 hover:underline"
      >
        条件をクリア
      </button>
    </div>
  );
}
