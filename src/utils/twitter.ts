// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { createHash, randomBytes } from 'node:crypto';

import { z } from 'zod';


/**
 * Twitter の API の既定の URL。
 */
const DEFAULT_API_URL = 'https://api.x.com';


/**
 * Twitter の認可画面の既定の URL。
 */
const DEFAULT_AUTHORIZE_URL = 'https://x.com/i/oauth2/authorize';


/**
 * 連携するアカウントに要求する権限。`offline.access` は、アクセストークンの期限が切れた後も更新して使い続けるために必要。
 */
const SCOPES = ['tweet.read', 'tweet.write', 'users.read', 'offline.access'];


/**
 * Twitter の応答を待つ時間（ms）。
 */
const REQUEST_TIMEOUT = 10_000;


/**
 * Twitter の API に接続するための設定。
 */
export type TwitterConfig = {
  clientId: string;
  clientSecret: string;
  apiUrl: string;
  authorizeUrl: string;
};


/**
 * アカウントを操作するためのトークン。
 */
export type TwitterTokens = {
  accessToken: string;
  /** アクセストークンを更新するためのトークン（更新すると新しいものに変わり、古いものは使えなくなる） */
  refreshToken: string;
  /** アクセストークンの有効期限 */
  expiresAt: Date;
};


/**
 * Twitter のアカウント。
 */
export type TwitterUser = {
  id: string;
  /** ユーザー名（`@` を除く） */
  username: string;
};


/**
 * Twitter の API がエラーを返した場合のエラー。
 */
export class TwitterApiError extends Error {
  /** ステータスコード */
  readonly status: number;
  /** OAuth のエラーコード（トークンに関する API のエラーの場合のみ） */
  readonly oauthError: string | null;

  constructor(status: number, detail: string | null, oauthError: string | null) {
    super(`Twitter API request failed: ${[status, oauthError, detail].filter(Boolean).join(' ')}`);
    this.status = status;
    this.oauthError = oauthError;
  }
}


const ErrorResponseSchema = z.object({
  detail: z.string().optional(),
  error: z.string().optional(),
  error_description: z.string().optional(),
});


const TokenResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string().optional(),
  expires_in: z.number(),
});


const UserResponseSchema = z.object({
  data: z.object({ id: z.string(), username: z.string() }),
});


const TweetResponseSchema = z.object({
  data: z.object({ id: z.string() }),
});


/**
 * Twitter の API に接続するための設定を、環境変数から読み取る。
 *
 * @returns 設定。クライアントの ID かシークレットが設定されていない場合は `null`
 */
export function getTwitterConfig(): TwitterConfig | null {
  const clientId = process.env.TWITTER_CLIENT_ID?.trim();
  const clientSecret = process.env.TWITTER_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return null;
  }
  return {
    clientId,
    clientSecret,
    apiUrl: process.env.TWITTER_API_URL?.trim() || DEFAULT_API_URL,
    authorizeUrl: process.env.TWITTER_AUTHORIZE_URL?.trim() || DEFAULT_AUTHORIZE_URL,
  };
}


/**
 * Twitter の API にリクエストを送信する。
 *
 * @param config - 設定
 * @param path - API のパス
 * @param init - リクエストの内容
 * @returns 応答の JSON
 * @throws Twitter がエラーを返した場合（{@link TwitterApiError}）
 */
async function requestApi(config: TwitterConfig, path: string, init: RequestInit): Promise<unknown> {
  const response = await fetch(new URL(path, config.apiUrl), { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT) });
  if (!response.ok) {
    const parsed = ErrorResponseSchema.safeParse(await response.json().catch(() => null));
    const { detail, error, error_description: description } = parsed.data ?? {};
    throw new TwitterApiError(response.status, detail ?? description ?? null, error ?? null);
  }
  return await response.json();
}


/**
 * トークンに関する API にリクエストを送信する。
 *
 * @param config - 設定
 * @param path - API のパス
 * @param parameters - パラメーター
 * @returns 応答の JSON
 */
async function requestOAuth(config: TwitterConfig, path: string, parameters: Record<string, string>): Promise<unknown> {
  const credentials = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');
  return await requestApi(config, path, {
    method: 'POST',
    headers: { Authorization: `Basic ${credentials}` },
    body: new URLSearchParams(parameters),
  });
}


/**
 * トークンの応答を変換する。
 *
 * @param response - 応答の JSON
 * @param currentRefreshToken - 応答に更新用のトークンが含まれない場合に、使い続けるもの
 * @returns トークン
 */
function parseTokens(response: unknown, currentRefreshToken?: string): TwitterTokens {
  const parsed = TokenResponseSchema.parse(response);
  const refreshToken = parsed.refresh_token ?? currentRefreshToken;
  if (!refreshToken) {
    throw new Error('Twitter did not issue a refresh token.');
  }
  return {
    accessToken: parsed.access_token,
    refreshToken,
    expiresAt: new Date(Date.now() + parsed.expires_in * 1000),
  };
}


/**
 * アカウントの連携を始めるための、認可画面の URL を生成する。
 *
 * `state` と `codeVerifier` は、連携を始めたブラウザだけが完了できるよう、Cookie に保存して認可後に検証すること。
 *
 * @param config - 設定
 * @param redirectUri - 認可後に戻る URL
 * @returns 認可画面の URL と、検証に使う値
 */
export function createTwitterAuthorization(
  config: TwitterConfig,
  redirectUri: string,
): { url: string; state: string; codeVerifier: string } {
  const state = randomBytes(32).toString('base64url');
  const codeVerifier = randomBytes(32).toString('base64url');
  const url = new URL(config.authorizeUrl);
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: config.clientId,
    redirect_uri: redirectUri,
    scope: SCOPES.join(' '),
    state,
    code_challenge: createHash('sha256').update(codeVerifier).digest('base64url'),
    code_challenge_method: 'S256',
  }).toString();
  return { url: url.href, state, codeVerifier };
}


/**
 * 認可コードをトークンに交換する。
 *
 * @param config - 設定
 * @param code - 認可コード
 * @param codeVerifier - 認可画面の URL を生成したときの値
 * @param redirectUri - 認可画面の URL を生成したときに指定した、認可後に戻る URL
 * @returns トークン
 */
export async function exchangeTwitterCode(
  config: TwitterConfig,
  code: string,
  codeVerifier: string,
  redirectUri: string,
): Promise<TwitterTokens> {
  return parseTokens(await requestOAuth(config, '/2/oauth2/token', {
    grant_type: 'authorization_code',
    code,
    code_verifier: codeVerifier,
    redirect_uri: redirectUri,
  }));
}


/**
 * アクセストークンを更新する。
 *
 * @param config - 設定
 * @param refreshToken - 更新用のトークン
 * @returns 新しいトークン
 */
export async function refreshTwitterTokens(config: TwitterConfig, refreshToken: string): Promise<TwitterTokens> {
  const response = await requestOAuth(config, '/2/oauth2/token', {
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });
  return parseTokens(response, refreshToken);
}


/**
 * トークンを無効にする。
 *
 * @param config - 設定
 * @param token - アクセストークンか、更新用のトークン
 */
export async function revokeTwitterToken(config: TwitterConfig, token: string): Promise<void> {
  await requestOAuth(config, '/2/oauth2/revoke', { token });
}


/**
 * トークンのアカウントを取得する。
 *
 * @param config - 設定
 * @param accessToken - アクセストークン
 * @returns アカウント
 */
export async function fetchTwitterUser(config: TwitterConfig, accessToken: string): Promise<TwitterUser> {
  const response = await requestApi(config, '/2/users/me', { headers: { Authorization: `Bearer ${accessToken}` } });
  return UserResponseSchema.parse(response).data;
}


/**
 * 投稿する。
 *
 * @param config - 設定
 * @param accessToken - アクセストークン
 * @param text - 投稿の本文
 * @returns 投稿の ID
 */
export async function createTweet(config: TwitterConfig, accessToken: string, text: string): Promise<string> {
  const response = await requestApi(config, '/2/tweets', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  return TweetResponseSchema.parse(response).data.id;
}
