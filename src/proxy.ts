// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>

import { NextResponse } from 'next/server';

import { getToken } from 'next-auth/jwt';

import type { NextRequest } from 'next/server';


/**
 * ログインした後に、開こうとしたページに戻るログインの URL を生成する。
 *
 * @param request - ページのリクエスト
 * @returns ログインの URL
 */
function createLoginUrl(request: NextRequest): URL {
  const { pathname, searchParams } = request.nextUrl;
  const query = new URLSearchParams(searchParams);
  query.delete('_rsc'); // 画面遷移のリクエストに Next.js が付けるもの
  const url = new URL('/admin/login', request.url);
  url.searchParams.set('next', query.size > 0 ? `${pathname}?${query}` : pathname);
  return url;
}


export async function proxy(request: NextRequest) {
  // Server Action は、転送すると権限がない理由が画面に届かないため、それぞれの処理での検証（`checkPermission`）に任せる
  if (request.method === 'POST' && request.headers.has('Next-Action')) {
    return NextResponse.next();
  }

  // 権限はページごとに検証するため（`requirePermission`）、ここではログインしているかどうかだけを確認する
  if (`${request.nextUrl.pathname}/`.startsWith('/admin/control/')) {
    const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
    // ユーザーIDのないトークン（以前の Google でのログインで発行されたもの）は、ログインしていないものとして扱う
    if (!token?.userId) {
      return NextResponse.redirect(createLoginUrl(request));
    }
  }

  return NextResponse.next();
}


export const config = {
  matcher: ['/admin/:path*'],
};
