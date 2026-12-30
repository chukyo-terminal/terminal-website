// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>

import NextAuth, { NextAuthOptions } from 'next-auth';

import { SESSION_MAX_AGE } from '@/lib/session';


/**
 * NextAuthのオプション。
 *
 * ログインは `/admin/login` で行うため、プロバイダーは使用しない。NextAuth は、セッションの有効期限の延長とログアウトにのみ使用する。
 */
const authOptions: NextAuthOptions = {
  providers: [],
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: 'jwt',
    maxAge: SESSION_MAX_AGE,
  },
  pages: {
    signIn: '/admin/login',
  },
};


/**
 * NextAuthのリクエストハンドラー。
 */
const handler = NextAuth(authOptions);


/**
 * GETおよびPOSTリクエストをNextAuthのリクエストハンドラーで処理する。
 */
export { handler as GET, handler as POST };
