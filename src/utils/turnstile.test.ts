// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { headers } from 'next/headers';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { verifyInteractiveTurnstileToken, verifyNonInteractiveTurnstileToken } from './turnstile';


vi.mock(import('next/headers'));


const EXPECTED = { action: 'post-feedback', cdata: 'post-1' };

const fetchMock = vi.fn<typeof fetch>();


/**
 * Siteverify の応答を設定する。
 *
 * @param body - 応答の本文
 */
function respondWith(body: object): void {
  fetchMock.mockResolvedValue(Response.json(body));
}


/**
 * Siteverify に送信した内容を返す。
 *
 * @returns 送信した内容
 */
const getSentBody = (): unknown => JSON.parse(fetchMock.mock.calls[0][1]?.body as string);


/**
 * リクエストのヘッダーを設定する。
 *
 * @param values - ヘッダー
 */
function setRequestHeaders(values: Record<string, string>): void {
  vi.mocked(headers).mockResolvedValue(new Headers(values) as unknown as Awaited<ReturnType<typeof headers>>);
}


beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('CLOUDFLARE_TURNSTILE_SECRET_KEY', 'interactive-secret');
  vi.stubEnv('CLOUDFLARE_TURNSTILE_NON_INTERACTIVE_SECRET_KEY', 'non-interactive-secret');
  setRequestHeaders({});
});


describe('Turnstile のトークンの検証', () => {
  it('ウィジェットの種類に応じたシークレットキーで検証する', async () => {
    respondWith({ success: true, ...EXPECTED });
    expect(await verifyInteractiveTurnstileToken('token', EXPECTED)).toBe(true);
    expect(getSentBody()).toEqual({ secret: 'interactive-secret', response: 'token' });

    fetchMock.mockReset();
    respondWith({ success: true, ...EXPECTED });
    expect(await verifyNonInteractiveTurnstileToken('token', EXPECTED)).toBe(true);
    expect(getSentBody()).toEqual({ secret: 'non-interactive-secret', response: 'token' });
  });

  it('Cloudflare を経由している場合は、訪問者の IP アドレスも送信する', async () => {
    setRequestHeaders({ 'cf-connecting-ip': '192.0.2.1' });
    respondWith({ success: true, ...EXPECTED });

    await verifyInteractiveTurnstileToken('token', EXPECTED);

    expect(getSentBody()).toMatchObject({ remoteip: '192.0.2.1' });
  });

  it.each([
    ['検証に失敗した', { success: false, 'error-codes': ['timeout-or-duplicate'], ...EXPECTED }],
    ['別のアクションで発行された', { success: true, ...EXPECTED, action: 'contact-email' }],
    ['別の記事のページで発行された', { success: true, ...EXPECTED, cdata: 'post-2' }],
    ['アクションと cData が応答に含まれない', { success: true }],
  ])('拒否する: %s', async (_name, response) => {
    respondWith(response);

    expect(await verifyInteractiveTurnstileToken('token', EXPECTED)).toBe(false);
  });

  it('テスト用のシークレットキーでは、アクションと cData を確認しない', async () => {
    vi.stubEnv('CLOUDFLARE_TURNSTILE_SECRET_KEY', '1x0000000000000000000000000000000AA');
    respondWith({ success: true });

    expect(await verifyInteractiveTurnstileToken('token', EXPECTED)).toBe(true);
  });

  it.each([undefined, null, '', 1, 'a'.repeat(2049)])('正しくないトークンは、送信せずに拒否する: %j', async (token) => {
    expect(await verifyInteractiveTurnstileToken(token, EXPECTED)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('シークレットキーが設定されていなければ拒否する', async () => {
    vi.stubEnv('CLOUDFLARE_TURNSTILE_SECRET_KEY', undefined);

    expect(await verifyInteractiveTurnstileToken('token', EXPECTED)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('Cloudflare と通信できなければ拒否する', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network'));
    expect(await verifyInteractiveTurnstileToken('token', EXPECTED)).toBe(false);

    fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 502 }));
    expect(await verifyInteractiveTurnstileToken('token', EXPECTED)).toBe(false);
  });
});
