// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { getSharedPostPath, isShareLinkDuration, isSharedPostPath, isShareToken } from './post-share';


const TOKEN = '0b6c1d2e-3f40-4a5b-8c6d-7e8f90a1b2c3';


describe('isShareToken', () => {
  it('小文字の UUID だけを受け付ける', () => {
    expect(isShareToken(TOKEN)).toBe(true);
  });

  it.each(['', TOKEN.toUpperCase(), `${TOKEN}0`, `${TOKEN}\n`, TOKEN.replaceAll('-', ''), `../${TOKEN}`])(
    '形式が正しくない値を拒否する: %j',
    (token) => {
      expect(isShareToken(token)).toBe(false);
    },
  );
});


describe('isShareLinkDuration', () => {
  it.each([1, 7, 30])('選択肢にある日数を受け付ける: %d', (days) => {
    expect(isShareLinkDuration(days)).toBe(true);
  });

  it.each([0, 2, 365, '7', null, undefined])('選択肢にない値を拒否する: %j', (days) => {
    expect(isShareLinkDuration(days)).toBe(false);
  });
});


describe('限定共有のページのパス', () => {
  it('トークンから作ったパスを、限定共有のページと判定する', () => {
    expect(getSharedPostPath(TOKEN)).toBe(`/posts/shared/${TOKEN}`);
    expect(isSharedPostPath(getSharedPostPath(TOKEN))).toBe(true);
  });

  it.each(['/posts', '/posts/shared', '/posts/shared-tips', '/posts/2026/shared'])('ほかのページ: %s', (pathname) => {
    expect(isSharedPostPath(pathname)).toBe(false);
  });
});
