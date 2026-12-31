// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it, vi } from 'vitest';

import { getSiteUrl } from './site-url';


describe('getSiteUrl', () => {
  it('設定した URL を返す', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', ' https://example.com ');

    expect(getSiteUrl()?.href).toBe('https://example.com/');
  });

  it.each([undefined, '', 'example.com'])('URL として読み取れなければ null を返す: %j', (value) => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', value);

    expect(getSiteUrl()).toBeNull();
  });
});
