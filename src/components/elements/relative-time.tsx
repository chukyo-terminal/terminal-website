// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { formatDateTime, formatRelativeTime } from '@/utils/date';

import type { JSX } from 'react';


/**
 * 基準日時からの経過時間（「3時間前」など）。正確な日時はツールチップに表示する。
 *
 * @param properties - プロパティ
 * @returns 経過時間
 */
export default function RelativeTime({ date, now, className }: {
  date: Date;
  /** 基準日時 */
  now: Date;
  className?: string;
}): JSX.Element {
  return (
    <time dateTime={date.toISOString()} title={formatDateTime(date)} className={className}>
      {formatRelativeTime(date, now)}
    </time>
  );
}
