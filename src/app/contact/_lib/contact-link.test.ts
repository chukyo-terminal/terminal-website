// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it, vi } from 'vitest';

import { buildContactLinkMailText, getContactSessionCookieOptions, toContactLinkUrl } from './contact-link';


const SITE_URL = new URL('https://example.com');
const EXPIRES_AT = new Date('2026-11-17T15:30:00Z');


describe('toContactLinkUrl', () => {
  it('トークンを含む URL を返す', () => {
    expect(toContactLinkUrl(SITE_URL, 'token')).toBe('https://example.com/contact/form/token');
  });
});


describe('getContactSessionCookieOptions', () => {
  it.each([['production', true], ['development', false]])('Cookie の secure 属性: %s → %s', (environment, secure) => {
    vi.stubEnv('NODE_ENV', environment);

    expect(getContactSessionCookieOptions(EXPIRES_AT)).toEqual({
      httpOnly: true, secure, sameSite: 'lax', path: '/contact/form', expires: EXPIRES_AT,
    });
  });
});


describe('buildContactLinkMailText', () => {
  it('入力用 URL を1行で書き、有効期限を日本標準時で示す', () => {
    const lines = buildContactLinkMailText({
      url: 'https://example.com/contact/form/token', expiresAt: EXPIRES_AT, siteUrl: SITE_URL,
    }).split('\n');

    expect(lines).toContain('https://example.com/contact/form/token');
    expect(lines).toContain('このURLの有効期限は 2026/11/18 00:30 です。');
  });
});
