// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

/**
 * 日本標準時と協定世界時の差（ms）。日本では夏時間を採用していないため固定値とする。
 */
const JST_OFFSET = 9 * 60 * 60 * 1000;


/**
 * 日付が属する年度を返す。
 *
 * 年度は4月1日から翌年3月31日までとし、日本標準時で判定する（協定世界時で判定すると、4月1日の 0:00〜9:00 が前年度になるため）。
 */
export function getFiscalYear(date: Date): number {
  const jst = new Date(date.getTime() + JST_OFFSET);
  const year = jst.getUTCFullYear();
  return jst.getUTCMonth() < 3 ? year - 1 : year;
}


export function getFiscalYearStart(year: number): Date {
  return new Date(Date.UTC(year, 3, 1));
}


/**
 * 日付（YYYY-MM-DD）をフォーマットする。
 *
 * @param value - 日付（YYYY-MM-DD）
 * @returns フォーマット済みの日付（例: `2026年11月17日`）
 */
export function formatDateString(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  return `${year}年${month}月${day}日`;
}


/**
 * 数値を2桁の文字列にする。
 *
 * @param value - 数値
 * @returns 2桁の文字列
 */
const pad = (value: number): string => String(value).padStart(2, '0');


/**
 * 日時を日本標準時の各要素に分解する。
 *
 * サーバーとブラウザで結果が変わらないよう、`Intl` を使わずに計算する。
 *
 * @param date - 日時
 * @returns 日本標準時の年・月・日・時・分
 */
function toJstParts(date: Date): { year: number; month: string; day: string; hour: string; minute: string } {
  const jst = new Date(date.getTime() + JST_OFFSET);
  return {
    year: jst.getUTCFullYear(),
    month: pad(jst.getUTCMonth() + 1),
    day: pad(jst.getUTCDate()),
    hour: pad(jst.getUTCHours()),
    minute: pad(jst.getUTCMinutes()),
  };
}


/**
 * 日時の年を日本標準時で返す。
 *
 * @param date - 日時
 * @returns 年
 */
export function getJstYear(date: Date): number {
  return toJstParts(date).year;
}


/**
 * 日付を日本標準時でフォーマットする。
 *
 * @param date - 日時
 * @returns フォーマット済みの日付（例: `2026/11/17`）
 */
export function formatDate(date: Date): string {
  const { year, month, day } = toJstParts(date);
  return `${year}/${month}/${day}`;
}


/**
 * 日時を日本標準時でフォーマットする。
 *
 * @param date - 日時
 * @returns フォーマット済みの日時（例: `2026/11/17 14:05`）
 */
export function formatDateTime(date: Date): string {
  const { hour, minute } = toJstParts(date);
  return `${formatDate(date)} ${hour}:${minute}`;
}


/**
 * 基準日時からの経過時間を、おおまかな表現でフォーマットする。30日以上前の場合は日付を返す。
 *
 * @param date - 日時
 * @param now - 基準日時
 * @returns フォーマット済みの文字列（例: `3時間前`）
 */
export function formatRelativeTime(date: Date, now: Date): string {
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60) {
    return 'たった今';
  }
  if (seconds < 60 * 60) {
    return `${Math.floor(seconds / 60)}分前`;
  }
  if (seconds < 24 * 60 * 60) {
    return `${Math.floor(seconds / (60 * 60))}時間前`;
  }
  if (seconds < 30 * 24 * 60 * 60) {
    return `${Math.floor(seconds / (24 * 60 * 60))}日前`;
  }
  return formatDate(date);
}


/**
 * 日本標準時でクリスマス（12月24日・25日）かどうかを判定する。
 */
export function isChristmas(date: Date): boolean {
  const jst = new Date(date.getTime() + JST_OFFSET);
  return jst.getUTCMonth() === 11 && [24, 25].includes(jst.getUTCDate());
}


/**
 * 日本標準時で年越し（12月31日・1月1日）かどうかを判定する。
 */
export function isYearTurn(date: Date): boolean {
  const jst = new Date(date.getTime() + JST_OFFSET);
  return (jst.getUTCMonth() === 11 && jst.getUTCDate() === 31) || (jst.getUTCMonth() === 0 && jst.getUTCDate() === 1);
}


/**
 * 日本標準時で三が日（1月1日〜3日）かどうかを判定する。
 */
export function isNewYearHolidays(date: Date): boolean {
  const jst = new Date(date.getTime() + JST_OFFSET);
  return jst.getUTCMonth() === 0 && jst.getUTCDate() <= 3;
}


/**
 * 年越しの期間（12月31日・1月1日）の日時から、その年越しで迎える元日の 0:00（日本標準時）を返す。
 */
export function getNewYear(date: Date): Date {
  const nextDay = new Date(date.getTime() + JST_OFFSET + 24 * 60 * 60 * 1000);
  return new Date(Date.UTC(nextDay.getUTCFullYear(), 0, 1) - JST_OFFSET);
}
