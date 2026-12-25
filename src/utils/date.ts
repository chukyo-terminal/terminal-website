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
 * 日時を日本標準時の日付でフォーマットする。
 *
 * @param date - 日時
 * @returns フォーマット済みの日付（例: `2026/11/17`）
 */
export const formatJstDate = (date: Date): string => new Intl.DateTimeFormat('ja-JP', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'Asia/Tokyo',
}).format(date);


/**
 * 日本標準時でクリスマス（12月24日・25日）かどうかを判定する。
 */
export function isChristmas(date: Date): boolean {
  const jst = new Date(date.getTime() + JST_OFFSET);
  return jst.getUTCMonth() === 11 && [24, 25].includes(jst.getUTCDate());
}
