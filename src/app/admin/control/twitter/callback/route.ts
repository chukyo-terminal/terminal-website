// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { NextResponse } from 'next/server';

import {
  AUTHORIZATION_COOKIE_NAME, TWITTER_PATH, getTwitterRedirectUri, parsePendingAuthorization,
} from '../_lib/authorization';
import { checkPermission } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { exchangeTwitterCode, fetchTwitterUser, getTwitterConfig } from '@/utils/twitter';
import { saveTwitterConnection } from '@/utils/twitter-connection';

import type { NextRequest } from 'next/server';
import type { ConnectionResult } from '../_lib/authorization';


/**
 * Twitterでの認可の結果を受け取り、アカウントを連携する。
 *
 * @param request - リクエスト
 * @returns 連携の結果
 */
async function connect(request: NextRequest): Promise<ConnectionResult> {
  const permissionError = await checkPermission('admin');
  if (permissionError) {
    logger.warn({ reason: permissionError }, 'Rejected the Twitter authorization');
    return 'failed';
  }
  const { searchParams } = request.nextUrl;
  const pending = parsePendingAuthorization(request.cookies.get(AUTHORIZATION_COOKIE_NAME)?.value);
  // 他人が始めた連携を完了させられないよう、このブラウザで始めたものかどうかを確かめる
  if (!pending || searchParams.get('state') !== pending.state) {
    logger.warn('Rejected the Twitter authorization because the state does not match');
    return 'failed';
  }
  const code = searchParams.get('code');
  if (!code) {
    const error = searchParams.get('error');
    if (error === 'access_denied') {
      return 'canceled';
    }
    logger.warn({ reason: error }, 'Twitter did not authorize the connection');
    return 'failed';
  }

  const config = getTwitterConfig();
  const redirectUri = getTwitterRedirectUri();
  if (!config || !redirectUri) {
    return 'failed';
  }
  try {
    const tokens = await exchangeTwitterCode(config, code, pending.codeVerifier, redirectUri);
    await saveTwitterConnection(await fetchTwitterUser(config, tokens.accessToken), tokens);
    return 'connected';
  } catch (e) {
    logger.error({ err: e }, 'Failed to connect the Twitter account');
    return 'failed';
  }
}


/**
 * Twitter での認可の後に開かれたときの処理。アカウントを連携し、Twitter連携ページに戻す。
 *
 * @param request - リクエスト
 * @returns リダイレクトのレスポンス
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const result = await connect(request);
  // リバースプロキシの内側で動作していても正しいホストに戻るよう、相対パスでリダイレクトする
  const response = new NextResponse(null, {
    status: 303,
    headers: { 'Location': `${TWITTER_PATH}?result=${result}`, 'Cache-Control': 'no-store' },
  });
  response.cookies.delete({ name: AUTHORIZATION_COOKIE_NAME, path: TWITTER_PATH });
  return response;
}
