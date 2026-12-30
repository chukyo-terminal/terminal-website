// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

/**
 * 主要な操作ボタンのクラス。
 */
export const PRIMARY_BUTTON_CLASS_NAME = 'inline-flex items-center gap-2 rounded bg-emerald-600 px-4 py-2 font-medium '
  + 'text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-emerald-600';


/**
 * 補助的な操作ボタンのクラス。
 */
export const SECONDARY_BUTTON_CLASS_NAME = 'inline-flex items-center gap-2 rounded border border-gray-600 px-4 py-2 '
  + 'font-medium text-gray-200 hover:border-gray-500 hover:bg-gray-800';


/**
 * 一覧や詳細の中に置く、小さな操作ボタンのクラス。
 */
export const ACTION_BUTTON_CLASS_NAME = 'inline-flex items-center justify-center gap-1.5 rounded border '
  + 'border-gray-700 px-2.5 py-1 text-sm text-gray-300 hover:border-gray-500 hover:bg-gray-800 hover:text-white '
  + 'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent';


/**
 * アイコンだけのボタンのクラス。ホバー時の文字色は、使う側で指定する。
 */
export const ICON_BUTTON_CLASS_NAME = 'rounded p-1.5 text-gray-400 transition-colors hover:bg-gray-700 '
  + 'disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent';


/**
 * 入力欄のクラス。
 */
export const INPUT_CLASS_NAME = 'w-full rounded border border-gray-600 bg-gray-900 px-3 py-2 text-gray-100 '
  + 'placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 aria-invalid:border-red-500';
