// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { createHash } from 'node:crypto';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createTweet, createTwitterAuthorization, exchangeTwitterCode, fetchTwitterUser, getTwitterConfig,
  refreshTwitterTokens,
} from './twitter';


const CONFIG = {
  clientId: 'id', clientSecret: 'secret', apiUrl: 'https://api.example', authorizeUrl: 'https://x.example/authorize',
};

const fetchMock = vi.fn<typeof fetch>();


/**
 * 送信したリクエストの内容を返す。
 *
 * @returns URL・ヘッダー・本文
 */
function getRequest(): { url: string; headers: Headers; body: string } {
  expect(fetchMock).toHaveBeenCalledOnce();
  const [url, init] = fetchMock.mock.calls[0];
  return { url: String(url), headers: new Headers(init?.headers), body: String(init?.body) };
}


beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});


describe('getTwitterConfig', () => {
  it('ID とシークレットの両方が設定されている場合だけ、設定を返す', () => {
    vi.stubEnv('TWITTER_CLIENT_ID', 'id');
    vi.stubEnv('TWITTER_CLIENT_SECRET', '');
    vi.stubEnv('TWITTER_API_URL', undefined);
    vi.stubEnv('TWITTER_AUTHORIZE_URL', undefined);
    expect(getTwitterConfig()).toBeNull();

    vi.stubEnv('TWITTER_CLIENT_SECRET', 'secret');
    expect(getTwitterConfig()).toEqual({
      clientId: 'id',
      clientSecret: 'secret',
      apiUrl: 'https://api.x.com',
      authorizeUrl: 'https://x.com/i/oauth2/authorize',
    });
  });
});


describe('createTwitterAuthorization', () => {
  it('PKCE を使い、更新用のトークンも要求する', () => {
    const { url, state, codeVerifier } = createTwitterAuthorization(CONFIG, 'https://example.com/callback');
    const { origin, pathname, searchParams } = new URL(url);

    expect(origin + pathname).toBe('https://x.example/authorize');
    expect(Object.fromEntries(searchParams)).toEqual({
      response_type: 'code',
      client_id: 'id',
      redirect_uri: 'https://example.com/callback',
      scope: 'tweet.read tweet.write users.read offline.access',
      state,
      code_challenge: createHash('sha256').update(codeVerifier).digest('base64url'),
      code_challenge_method: 'S256',
    });
  });
});


describe('exchangeTwitterCode', () => {
  it('認可コードをトークンに交換する', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-01T00:00:00Z') });
    fetchMock.mockResolvedValue(Response.json({ access_token: 'access', refresh_token: 'refresh', expires_in: 7200 }));

    await expect(exchangeTwitterCode(CONFIG, 'code', 'verifier', 'https://example.com/callback')).resolves.toEqual({
      accessToken: 'access', refreshToken: 'refresh', expiresAt: new Date('2027-01-01T02:00:00Z'),
    });
    const { url, headers, body } = getRequest();
    expect(url).toBe('https://api.example/2/oauth2/token');
    expect(headers.get('Authorization')).toBe(`Basic ${btoa('id:secret')}`);
    expect(Object.fromEntries(new URLSearchParams(body))).toEqual({
      grant_type: 'authorization_code',
      code: 'code',
      code_verifier: 'verifier',
      redirect_uri: 'https://example.com/callback',
    });
    vi.useRealTimers();
  });

  it('更新用のトークンが発行されなければ、エラーにする', async () => {
    fetchMock.mockResolvedValue(Response.json({ access_token: 'access', expires_in: 7200 }));

    await expect(exchangeTwitterCode(CONFIG, 'code', 'verifier', 'https://example.com/callback')).rejects.toThrow();
  });
});


describe('refreshTwitterTokens', () => {
  it('新しい更新用のトークンが返されなければ、今のものを使い続ける', async () => {
    fetchMock.mockResolvedValue(Response.json({ access_token: 'access', expires_in: 7200 }));

    await expect(refreshTwitterTokens(CONFIG, 'current')).resolves.toMatchObject({ refreshToken: 'current' });
  });

  it('OAuth のエラーコードを取り出す', async () => {
    fetchMock.mockResolvedValue(Response.json({ error: 'invalid_grant' }, { status: 400 }));

    await expect(refreshTwitterTokens(CONFIG, 'current')).rejects.toMatchObject({
      status: 400, oauthError: 'invalid_grant',
    });
  });
});


describe('fetchTwitterUser', () => {
  it('アカウントを取得する', async () => {
    fetchMock.mockResolvedValue(Response.json({ data: { id: '1', name: 'ターミナル', username: 'chukyo_terminal' } }));

    await expect(fetchTwitterUser(CONFIG, 'access')).resolves.toEqual({ id: '1', username: 'chukyo_terminal' });
  });
});


describe('createTweet', () => {
  it('本文を投稿し、投稿の ID を返す', async () => {
    fetchMock.mockResolvedValue(Response.json({ data: { id: '10', text: '本文' } }, { status: 201 }));

    await expect(createTweet(CONFIG, 'access', '本文')).resolves.toBe('10');
    const { url, headers, body } = getRequest();
    expect(url).toBe('https://api.example/2/tweets');
    expect(headers.get('Authorization')).toBe('Bearer access');
    expect(JSON.parse(body)).toEqual({ text: '本文' });
  });

  it('エラーの理由を含める', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ title: 'Forbidden', detail: '重複' }, { status: 403 }));
    await expect(createTweet(CONFIG, 'access', '本文')).rejects.toThrow('403 重複');

    fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 503 }));
    await expect(createTweet(CONFIG, 'access', '本文')).rejects.toThrow('503');
  });
});
