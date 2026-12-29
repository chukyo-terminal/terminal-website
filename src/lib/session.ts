import { cookies } from 'next/headers';

import { encode } from 'next-auth/jwt';

import type { Account } from '@/lib/account';


// NextAuthのJWTトークンにユーザーの情報を追加するための型定義
declare module 'next-auth/jwt' {
  interface JWT {
    /** ユーザーID。Kerberos でログインしたトークンにだけ含まれる（以前の Google でのログインのトークンにはない） */
    userId?: number;
    mode?: 'user' | 'root';
    isSudoer?: boolean;
  }
}


// NextAuthのセッションにmode, isSudoerを追加するための型定義
// WARNING: この値をアクセス制限に使用しないこと
declare module 'next-auth' {
  interface Session {
    user: {
      mode?: 'user' | 'root';
      isSudoer?: boolean;
    };
  }
}


/**
 * セッションの有効期間（秒）。
 */
export const SESSION_MAX_AGE = 4 * 60 * 60; // 4時間


/**
 * ログインしたユーザーのセッションを開始する。
 *
 * NextAuth にはチケットでログインするプロバイダーがないため、NextAuth と同じ形式のセッションの Cookie を発行する。
 * Cookie を変更するため、Server Action または Route Handler からのみ呼び出すこと。
 *
 * @param account - ログインしたユーザー
 */
export async function startSession(account: Account): Promise<void> {
  const isSecure = process.env.NEXTAUTH_URL?.startsWith('https://') ?? false;
  const value = await encode({
    token: {
      sub: String(account.id),
      name: account.name,
      userId: account.id,
      mode: 'user',
      isSudoer: account.isSudoer,
    },
    secret: process.env.NEXTAUTH_SECRET!,
    maxAge: SESSION_MAX_AGE,
  });
  const cookieStore = await cookies();
  cookieStore.set(`${isSecure ? '__Secure-' : ''}next-auth.session-token`, value, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: isSecure,
    maxAge: SESSION_MAX_AGE,
  });
}
