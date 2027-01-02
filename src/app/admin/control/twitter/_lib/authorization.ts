// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { z } from 'zod';

import { getSiteUrl } from '@/utils/site-url';


/**
 * Twitter連携ページのパス。
 */
export const TWITTER_PATH = '/admin/control/twitter';


/**
 * 連携を始めたブラウザを、認可後に検証するための値を保存する Cookie の名前。
 */
export const AUTHORIZATION_COOKIE_NAME = 'twitter-authorization';


/**
 * 連携を始めてから、認可を終えるまでの制限時間（秒）。
 */
const AUTHORIZATION_MAX_AGE = 10 * 60;


/**
 * 連携の結果（Twitter連携ページの `result` クエリパラメーター）。
 */
export type ConnectionResult = 'connected' | 'canceled' | 'failed';


const PendingAuthorizationSchema = z.object({
  state: z.string().min(1),
  codeVerifier: z.string().min(1),
});


/**
 * 認可後に検証するための値。
 */
export type PendingAuthorization = z.infer<typeof PendingAuthorizationSchema>;


/**
 * 認可後に検証するための値を保存する Cookie の設定を返す。
 *
 * @returns Cookie の設定
 */
export function getAuthorizationCookieOptions() {
  return {
    httpOnly: true,
    // Twitter から戻るときにも送られるようにする
    sameSite: 'lax',
    path: TWITTER_PATH,
    secure: getSiteUrl()?.protocol === 'https:',
    maxAge: AUTHORIZATION_MAX_AGE,
  } as const;
}


/**
 * Cookie に保存した、認可後に検証するための値を読み取る。
 *
 * @param value - Cookie の値
 * @returns 検証するための値。正しくない場合は `null`
 */
export function parsePendingAuthorization(value: string | undefined): PendingAuthorization | null {
  try {
    return PendingAuthorizationSchema.safeParse(JSON.parse(value ?? '')).data ?? null;
  } catch {
    return null;
  }
}


/**
 * 認可後に戻る URL を返す。Twitterの Developer Console に登録したものと一致する必要がある。
 *
 * @returns 認可後に戻る URL。サイトの URL が設定されていない場合は `null`
 */
export function getTwitterRedirectUri(): string | null {
  const siteUrl = getSiteUrl();
  return siteUrl && new URL(`${TWITTER_PATH}/callback`, siteUrl).href;
}
