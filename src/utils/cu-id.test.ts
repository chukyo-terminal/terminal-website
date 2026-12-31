// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { normalizeCuId } from './cu-id';


describe('normalizeCuId', () => {
  it.each([
    ['x000011', 'X000011'],
    ['X00001M', 'X00001m'],
    ['x00001D', 'X00001d'],
  ])('保存する形式に揃える: %s', (value, expected) => {
    expect(normalizeCuId(value)).toBe(expected);
  });

  it.each(['', 'X00001', 'X0000111', '1000011', 'X00001a', ' X000011', 'X000011\n'])(
    '形式が正しくなければ null を返す: %j',
    (value) => {
      expect(normalizeCuId(value)).toBeNull();
    },
  );
});
