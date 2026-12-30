// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { findAccountByPrincipal } from '@/lib/account';
import { InvalidTicketError, verifyTicket } from '@/lib/kerberos';
import { logger } from '@/lib/logger';
import { startSession } from '@/lib/session';
import { SITE_TITLE } from '@/utils/json-ld';

import type { NextRequest } from 'next/server';


/**
 * ログインした後に表示する既定のページ。
 */
const DEFAULT_PATH = '/admin/control';


/**
 * ログインした後に表示するページのパスを返す。
 *
 * 他のサイトに移動させられないよう、管理画面のパス以外は使用しない。
 *
 * @param next - 指定されたパス
 * @returns 管理画面のパス
 */
function getRedirectPath(next: string | null): string {
  const base = 'http://localhost';
  const url = URL.parse(next ?? '', base);
  return url?.origin === base && `${url.pathname}/`.startsWith(`${DEFAULT_PATH}/`)
    ? url.pathname + url.search
    : DEFAULT_PATH;
}


/**
 * ログインできなかった場合に表示するページを生成する。
 *
 * ステータスコードと `WWW-Authenticate` ヘッダーを指定する必要があり、React のページでは生成できないため、HTML を直接返す。
 *
 * @param status - ステータスコード
 * @param message - 表示するメッセージ（HTML としてそのまま出力する）
 * @param path - ログインした後に表示するページのパス
 * @returns レスポンス
 */
function createErrorResponse(status: number, message: string, path: string): Response {
  const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>管理者ログイン | ${SITE_TITLE}</title>
<style>
body { display: grid; place-content: center; gap: 1.5rem; min-height: 100vh; margin: 0; padding: 1rem;
  box-sizing: border-box; background: #111827; color: #f3f4f6; font-family: sans-serif; text-align: center; }
p { margin: 0; }
a { color: #34d399; }
</style>
</head>
<body>
<p>${message}</p>
<p><a href="/admin/login?next=${encodeURIComponent(path)}">再試行</a></p>
</body>
</html>
`;
  return new Response(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}


/**
 * Kerberos のチケット（SPNEGO。RFC 4559）でログインする。
 *
 * チケットがない場合は、401 と `WWW-Authenticate` ヘッダーでブラウザに要求する。ブラウザがチケットを送らなければ 401 の本文が表示される。
 *
 * @param request - リクエスト。`next` クエリパラメーターで、ログインした後に表示する管理画面のパスを指定できる
 * @returns レスポンス
 */
export async function GET(request: NextRequest): Promise<Response> {
  const path = getRedirectPath(request.nextUrl.searchParams.get('next'));
  const token = /^Negotiate +(\S+)$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!token) {
    const response = createErrorResponse(401, 'ログインには Kerberos のチケットが必要です。', path);
    response.headers.set('WWW-Authenticate', 'Negotiate');
    return response;
  }

  try {
    const ticket = await verifyTicket(token);
    const account = await findAccountByPrincipal(ticket.principal);
    if (!account) {
      return createErrorResponse(403, 'このアカウントでは管理画面を利用できません。', path);
    }
    await startSession(account);
    const headers = new Headers({ 'Location': path, 'Cache-Control': 'no-store' });
    if (ticket.response) {
      headers.set('WWW-Authenticate', `Negotiate ${ticket.response}`);
    }
    return new Response(null, { status: 303, headers });
  } catch (e) {
    if (e instanceof InvalidTicketError) {
      // 設定の誤り（keytab の鍵や時刻のずれなど）を調べられるよう、理由を記録する（トークンは含まない）
      logger.warn({ reason: e.message }, 'Kerberos ticket was rejected');
      return createErrorResponse(403, 'Kerberos のチケットを確認できませんでした。', path);
    }
    logger.error({ err: e }, 'Failed to log in with Kerberos');
    return createErrorResponse(503, 'ログインできませんでした。時間をおいて再度お試しください。', path);
  }
}
