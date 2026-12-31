// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { isNotEmptyString, isNullOrNotEmptyString, normalizeForSearch, trimUnprintableCharacters } from './string';


describe('trimUnprintableCharacters', () => {
  it('ゼロ幅の文字と、前後の空白を除く', () => {
    expect(trimUnprintableCharacters('\uFEFF 題\u200B名 \u200D')).toBe('題名');
  });

  it.each([null, undefined])('文字列でなければ undefined を返す: %j', (value) => {
    expect(trimUnprintableCharacters(value)).toBeUndefined();
  });
});


describe('空でない文字列の判定', () => {
  it.each(['', ' \n', '\u200B', undefined])('見える文字がなければ、空とみなす: %j', (value) => {
    expect(isNotEmptyString(value)).toBe(false);
    expect(isNullOrNotEmptyString(value)).toBe(false);
  });

  it('null を許すのは isNullOrNotEmptyString だけ', () => {
    expect(isNotEmptyString(null)).toBe(false);
    expect(isNullOrNotEmptyString(null)).toBe(true);
  });
});


describe('normalizeForSearch', () => {
  it('全角・半角、大文字・小文字、前後の空白の違いをなくす', () => {
    expect(normalizeForSearch('\u{3000}Ｎｅｘｔ.JS ｶﾞｲﾄﾞ ')).toBe('next.js ガイド');
  });
});
