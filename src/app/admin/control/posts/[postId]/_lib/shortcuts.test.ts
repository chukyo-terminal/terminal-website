// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { formatShortcut } from './shortcuts';


describe('formatShortcut', () => {
  it.each([
    ['Mod-s', 'Ctrl+S', '⌘S'],
    ['Mod-Shift-x', 'Ctrl+Shift+X', '⌘⇧X'],
    ['Mod-Alt-g', 'Ctrl+Alt+G', '⌘⌥G'],
    ['Shift-Tab', 'Shift+Tab', '⇧Tab'],
    ['Escape', 'Esc', 'Esc'],
  ])('%s → %s（Apple 製品では %s）', (key, expected, expectedOnApple) => {
    expect(formatShortcut(key, false)).toBe(expected);
    expect(formatShortcut(key, true)).toBe(expectedOnApple);
  });
});
