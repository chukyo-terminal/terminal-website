// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { ICON_BUTTON_CLASS_NAME } from '@/styles/class-names';

import type { LucideIcon } from 'lucide-react';
import type { JSX } from 'react';


/**
 * アイコンだけのボタン（一覧の行の操作など）。
 *
 * @param properties - プロパティ
 * @returns ボタン
 */
export default function IconButton({ icon: Icon, label, title, isDanger = false, disabled, onClick }: {
  icon: LucideIcon;
  /** 読み上げ用の名前（操作対象を含める） */
  label: string;
  /** ツールチップ */
  title: string;
  /** 削除など、元に戻せない操作かどうか */
  isDanger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}): JSX.Element {
  return (
    <button
      type="button"
      aria-label={label}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`${ICON_BUTTON_CLASS_NAME} ${isDanger ? 'hover:text-red-400' : 'hover:text-white'}`}
    >
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  );
}
