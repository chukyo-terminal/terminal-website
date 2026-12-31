// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { interpolateScrollTop } from './scroll-sync';


describe('interpolateScrollTop', () => {
  const anchors = [{ line: 2, top: 100 }, { line: 4, top: 300 }, { line: 4, top: 350 }, { line: 10, top: 950 }];

  it.each([
    [0, 100], // 最初のブロックより前
    [2, 100],
    [3, 200],
    [3.5, 250],
    [4, 350], // 同じ行に複数の要素がある場合は、最後のもの
    [7, 650],
    [10, 950],
    [99, 950], // 最後のブロックより後
  ])('%d 行目 → %d px', (line, expected) => {
    expect(interpolateScrollTop(anchors, line)).toBe(expected);
  });

  it('プレビューが空の場合は0を返す', () => {
    expect(interpolateScrollTop([], 5)).toBe(0);
  });
});
