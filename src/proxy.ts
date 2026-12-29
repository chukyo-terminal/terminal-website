import { NextResponse } from 'next/server';

import { getToken } from 'next-auth/jwt';

import type { NextRequest } from 'next/server';


/**
 * URLパスを階層ごとに読み取るためのユーティリティクラス。
 *
 * 例: `/admin/control/root` というパスがあった場合、最初の `next()` 呼び出しで "admin"、次の呼び出しで "control"、最後の呼び出しで "root" を返す。
 */
class PathSegmentReader {
  private segments: string[];
  private index: number;

  /**
   * `PathSegmentReader` のインスタンスを生成する。
   *
   * @param path - 読み取るURLパス。例: `/admin/control/root`
   */
  constructor(path: string) {
    this.segments = path.split('/').slice(1);
    this.index = 0;
  }

  /**
   * 次のパス階層を取得する。
   *
   * @returns 次のパス階層、存在しない場合は `null`
   */
  public next(): string | null {
    return this.index < this.segments.length ? this.segments[this.index++] : null;
  }
}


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

  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  const pathSegments = new PathSegmentReader(request.nextUrl.pathname);

  switch (pathSegments.next()) {
    case 'admin': {
      switch (pathSegments.next()) {
        case 'control': {
          // ユーザーIDのないトークン（以前の Google でのログインで発行されたもの）は、ログインしていないものとして扱う
          if (!token?.userId) {
            // ログインしていない場合はログインへリダイレクト
            return NextResponse.redirect(createLoginUrl(request));
          } else {
            switch (pathSegments.next()) {
              case 'root': {
                if (token.mode === 'root') { // eslint-disable-line unicorn/prefer-ternary
                  // 上級管理者はそのままアクセスを許可
                  return NextResponse.next();
                } else {
                  // 一般管理者は通常の管理画面へリダイレクト
                  return NextResponse.redirect(new URL('/admin/control', request.url));
                }
              }
              default: {
                if (token.mode === 'root') { // eslint-disable-line unicorn/prefer-ternary
                  // 上級管理者は上級管理者用の管理画面へリダイレクト
                  return NextResponse.redirect(new URL('/admin/control/root', request.url));
                } else {
                  // 一般管理者はそのままアクセスを許可
                  return NextResponse.next();
                }
              }
            }
          }
        }
      }
    }
  }

  return NextResponse.next();
}


export const config = {
  matcher: ['/admin/:path*'],
};
