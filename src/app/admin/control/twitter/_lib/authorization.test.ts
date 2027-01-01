// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it, vi } from 'vitest';

import { getTwitterRedirectUri, parsePendingAuthorization } from './authorization';


describe('parsePendingAuthorization', () => {
  it('保存した値を読み取る', () => {
    expect(parsePendingAuthorization('{"state":"a","codeVerifier":"b"}')).toEqual({ state: 'a', codeVerifier: 'b' });
  });

  it('正しくない値は受け付けない', () => {
    for (const value of [undefined, '', '{', 'null', '{"state":"a"}', '{"state":"","codeVerifier":"b"}']) {
      expect(parsePendingAuthorization(value)).toBeNull();
    }
  });
});


describe('getTwitterRedirectUri', () => {
  it('サイトの URL から生成する', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://example.com/');
    expect(getTwitterRedirectUri()).toBe('https://example.com/admin/control/twitter/callback');

    vi.stubEnv('NEXT_PUBLIC_APP_URL', '');
    expect(getTwitterRedirectUri()).toBeNull();
  });
});
