// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

/**
 * CU_ID（学籍番号）の形式。`users` テーブルの `valid_cu_id` 制約と同じ条件。
 */
const CU_ID_PATTERN = /^[A-Z]\d{5}[md\d]$/;


/**
 * CU_ID を、`users` テーブルに保存する形式（先頭の英字は大文字、大学院生の末尾の `m`・`d` は小文字）に揃える。
 *
 * @param value - CU_ID（大文字小文字は問わない）
 * @returns 揃えた CU_ID。形式が正しくない場合は `null`
 */
export function normalizeCuId(value: string): string | null {
  const cuId = value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
  return CU_ID_PATTERN.test(cuId) ? cuId : null;
}
