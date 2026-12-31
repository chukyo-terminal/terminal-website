// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { findSeasonalCommands } from './seasonal-command';


describe('findSeasonalCommands', () => {
  it.each([
    ['2026-12-23T12:00:00+09:00', []],
    ['2026-12-24T12:00:00+09:00', ['christmas']],
    ['2026-12-31T12:00:00+09:00', ['joya']],
    ['2027-01-01T12:00:00+09:00', ['omikuji', 'joya']],
    ['2027-01-03T12:00:00+09:00', ['omikuji']],
  ])('%s に実行できるコマンドを、優先する順に返す', (date, expected) => {
    expect(findSeasonalCommands(new Date(date)).map(({ name }) => name)).toEqual(expected);
  });
});
