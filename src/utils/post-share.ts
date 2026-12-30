// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

/**
 * 未公開の記事の限定共有に関する型とユーティリティ。
 *
 * サーバーとブラウザの両方で使用できるよう、データベースには依存しない。
 */


/**
 * 限定共有のページのパス（この後にトークンが続く）。
 */
const SHARED_POST_BASE_PATH = '/posts/shared';


/**
 * 共有リンクの有効期間の選択肢（日数）。
 */
export const SHARE_LINK_DURATIONS = [1, 7, 30] as const;


/**
 * 共有リンクの有効期間（日数）。
 */
export type ShareLinkDuration = typeof SHARE_LINK_DURATIONS[number];


/**
 * 共有リンクの有効期間の既定値（日数）。
 */
export const DEFAULT_SHARE_LINK_DURATION: ShareLinkDuration = 7;


/**
 * 共有リンク。
 */
export type ShareLink = {
  /** URL に含めるトークン */
  token: string;
  /** 有効期限 */
  expiresAt: Date;
};


/**
 * トークン（UUID）のパターン（小文字のみ）。
 */
const SHARE_TOKEN_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;


/**
 * トークンが正しい形式であるかを検証する。
 *
 * @param token - 検証する値
 * @returns 正しい形式の場合は `true`
 */
export const isShareToken = (token: string): boolean => SHARE_TOKEN_PATTERN.test(token);


/**
 * 共有リンクの有効期間として指定できる値であるかを検証する。
 *
 * @param days - 検証する値（日数）
 * @returns 指定できる場合は `true`
 */
export const isShareLinkDuration = (days: unknown): days is ShareLinkDuration => (
  (SHARE_LINK_DURATIONS as readonly unknown[]).includes(days)
);


/**
 * 限定共有のページのパスを返す。
 *
 * @param token - トークン
 * @returns パス（例: `/posts/shared/0b6c…`）
 */
export const getSharedPostPath = (token: string): string => `${SHARED_POST_BASE_PATH}/${token}`;


/**
 * 限定共有のページのパスであるかを判定する。
 *
 * @param pathname - パス
 * @returns 限定共有のページのパスの場合は `true`
 */
export const isSharedPostPath = (pathname: string): boolean => pathname.startsWith(`${SHARED_POST_BASE_PATH}/`);
