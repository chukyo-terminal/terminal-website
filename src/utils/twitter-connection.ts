// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { twitterConnectionTable } from '@/db/schema';
import { db } from '@/lib/drizzle';
import { logger } from '@/lib/logger';
import { TwitterApiError, getTwitterConfig, refreshTwitterTokens, revokeTwitterToken } from '@/utils/twitter';

import type { TwitterConfig, TwitterTokens, TwitterUser } from '@/utils/twitter';


/**
 * アクセストークンを、有効期限のどれだけ前に更新するか（ms）。
 */
const REFRESH_MARGIN = 60 * 1000;


/**
 * 連携しているアカウント。
 */
export type TwitterConnection = {
  /** ユーザー名（`@` を除く） */
  username: string;
  /** 連携した日時 */
  connectedAt: Date;
};


/**
 * 記事の公開を告知するアカウントを取得する。
 *
 * @returns アカウント。連携していない場合や、Twitter の API の設定がされていない場合は `null`
 */
export async function getTwitterConnection(): Promise<TwitterConnection | null> {
  if (!getTwitterConfig()) {
    return null;
  }
  const [connection] = await db
    .select({ username: twitterConnectionTable.username, connectedAt: twitterConnectionTable.createdAt })
    .from(twitterConnectionTable);
  return connection ?? null;
}


/**
 * アカウントを連携する。既に連携している場合は置き換える。
 *
 * @param user - アカウント
 * @param tokens - トークン
 */
export async function saveTwitterConnection(user: TwitterUser, tokens: TwitterTokens): Promise<void> {
  const values = { userId: user.id, username: user.username, ...tokens };
  await db
    .insert(twitterConnectionTable)
    .values(values)
    .onConflictDoUpdate({ target: twitterConnectionTable.id, set: { ...values, createdAt: new Date() } });
}


/**
 * アカウントの連携を解除する。Twitter でトークンを無効にできなくても、保存したトークンは削除する。
 */
export async function deleteTwitterConnection(): Promise<void> {
  const [deleted] = await db
    .delete(twitterConnectionTable)
    .returning({ refreshToken: twitterConnectionTable.refreshToken });
  const config = getTwitterConfig();
  if (!deleted || !config) {
    return;
  }
  try {
    await revokeTwitterToken(config, deleted.refreshToken);
  } catch (e) {
    logger.warn({ err: e }, 'Failed to revoke the Twitter token');
  }
}


/**
 * 連携しているアカウントのアクセストークンを取得する。有効期限が近い場合は更新する。
 *
 * 更新用のトークンは1回しか使えないため、同時に更新しないよう、行をロックしてから更新する。
 *
 * @param config - 設定
 * @returns アクセストークン。連携していない場合は `null`
 * @throws 更新できなかった場合（Twitter で連携が取り消されていた場合は、連携を解除する）
 */
export async function getTwitterAccessToken(config: TwitterConfig): Promise<string | null> {
  const result = await db.transaction(async (tx) => {
    const [connection] = await tx.select().from(twitterConnectionTable).for('update');
    if (!connection) {
      return { accessToken: null };
    }
    if (connection.expiresAt.getTime() - REFRESH_MARGIN > Date.now()) {
      return { accessToken: connection.accessToken };
    }
    try {
      const tokens = await refreshTwitterTokens(config, connection.refreshToken);
      await tx.update(twitterConnectionTable).set(tokens);
      return { accessToken: tokens.accessToken };
    } catch (e) {
      // 更新用のトークンが無効な場合は、連携し直さない限り使えないため解除する（ここでエラーを投げると、削除も取り消される）
      if (e instanceof TwitterApiError && (e.oauthError === 'invalid_grant' || e.oauthError === 'invalid_request')) {
        await tx.delete(twitterConnectionTable);
        return { error: e };
      }
      throw e;
    }
  });
  if (result.error) {
    throw new Error('The Twitter account must be reconnected.', { cause: result.error });
  }
  return result.accessToken ?? null;
}
