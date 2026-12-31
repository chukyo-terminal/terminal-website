// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import {
  formatDate, formatDateString, formatDateTime, formatRelativeTime, getFiscalYear, getFiscalYearStart, getJstYear,
  getNewYear, isChristmas, isNewYearHolidays, isYearTurn,
} from './date';


/**
 * 日本標準時の日時を `Date` にする。
 *
 * @param value - 日時（例: `2026-04-01T00:00:00`）
 * @returns 日時
 */
const jst = (value: string): Date => new Date(`${value}+09:00`);


describe('getFiscalYear', () => {
  it.each([
    ['2026-03-31T23:59:59', 2025],
    ['2026-04-01T00:00:00', 2026],
    ['2026-12-31T23:59:59', 2026],
    ['2027-01-01T00:00:00', 2026],
  ])('日本標準時の4月1日に年度を切り替える: %s', (value, expected) => {
    expect(getFiscalYear(jst(value))).toBe(expected);
  });
});


describe('getFiscalYearStart', () => {
  it('4月1日の日中は、その年度に含まれる', () => {
    expect(getFiscalYearStart(2026) <= jst('2026-04-01T12:00:00')).toBe(true);
    expect(getFiscalYearStart(2026) > jst('2026-03-31T23:59:59')).toBe(true);
  });

  // 既知の不具合（#298）。修正したら、このテストが失敗するようになるため、`it.fails` を `it` に変える
  it.fails('getFiscalYear と同じ日時に年度を切り替える', () => {
    expect(getFiscalYearStart(2026)).toEqual(jst('2026-04-01T00:00:00'));
  });
});


describe('日付の表示', () => {
  it('日本標準時で表示する', () => {
    const date = new Date('2026-12-31T15:05:00Z');

    expect(getJstYear(date)).toBe(2027);
    expect(formatDate(date)).toBe('2027/01/01');
    expect(formatDateTime(date)).toBe('2027/01/01 00:05');
  });

  it('YYYY-MM-DD を、先頭の0を除いて表示する', () => {
    expect(formatDateString('2026-04-01')).toBe('2026年4月1日');
  });
});


describe('formatRelativeTime', () => {
  const now = jst('2026-11-17T12:00:00');

  it.each([
    ['2026-11-17T12:00:30', 'たった今'], // サーバーとの時刻のずれで、未来の日時になる場合
    ['2026-11-17T11:59:01', 'たった今'],
    ['2026-11-17T11:59:00', '1分前'],
    ['2026-11-17T11:00:01', '59分前'],
    ['2026-11-17T11:00:00', '1時間前'],
    ['2026-11-16T12:00:01', '23時間前'],
    ['2026-11-16T12:00:00', '1日前'],
    ['2026-10-18T12:00:01', '29日前'],
    ['2026-10-18T12:00:00', '2026/10/18'],
  ])('%s は「%s」と表示する', (value, expected) => {
    expect(formatRelativeTime(jst(value), now)).toBe(expected);
  });
});


describe('期間限定の日付の判定', () => {
  it.each([
    ['2026-12-23T23:59:59', false],
    ['2026-12-24T00:00:00', true],
    ['2026-12-25T23:59:59', true],
    ['2026-12-26T00:00:00', false],
  ])('クリスマス: %s → %s', (value, expected) => {
    expect(isChristmas(jst(value))).toBe(expected);
  });

  it.each([
    ['2026-12-30T23:59:59', false],
    ['2026-12-31T00:00:00', true],
    ['2027-01-01T23:59:59', true],
    ['2027-01-02T00:00:00', false],
  ])('年越し: %s → %s', (value, expected) => {
    expect(isYearTurn(jst(value))).toBe(expected);
  });

  it.each([
    ['2026-12-31T23:59:59', false],
    ['2027-01-01T00:00:00', true],
    ['2027-01-03T23:59:59', true],
    ['2027-01-04T00:00:00', false],
  ])('三が日: %s → %s', (value, expected) => {
    expect(isNewYearHolidays(jst(value))).toBe(expected);
  });
});


describe('getNewYear', () => {
  it.each(['2026-12-31T00:00:00', '2026-12-31T23:59:59', '2027-01-01T00:00:00', '2027-01-01T23:59:59'])(
    '年越しの前後のどちらでも、同じ元日を返す: %s',
    (value) => {
      expect(getNewYear(jst(value))).toEqual(jst('2027-01-01T00:00:00'));
    },
  );
});
