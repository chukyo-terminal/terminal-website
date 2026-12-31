// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { getFortune, getMessages, OMIKUJI_TOTAL, parseOmikujiNumber } from '@/utils/omikuji';


describe('parseOmikujiNumber', () => {
  it.each([['1', 1], ['96', 96], ['100', 100]])('%s を番号として読み取る', (value, expected) => {
    expect(parseOmikujiNumber(value)).toBe(expected);
  });

  it.each(['', '0', '01', '101', '-1', '1.5', '1e1', 'abc', ['1', '2'], null, undefined])('%s は受け付けない', (value) => {
    expect(parseOmikujiNumber(value)).toBeNull();
  });
});


describe('getFortune', () => {
  it('運勢ごとの本数が、設定した本数と一致する', () => {
    const counts = new Map<string, number>();
    for (let number = 1; number <= OMIKUJI_TOTAL; number += 1) {
      const { name } = getFortune(number);
      counts.set(name, (counts.get(name) ?? 0) + 1);
      expect(getMessages(number).every(({ message }) => message)).toBe(true);
    }
    expect(Object.fromEntries(counts)).toEqual({ 大吉: 17, 中吉: 18, 小吉: 18, 吉: 20, 末吉: 14, 凶: 10, 大凶: 3 });
  });
});
