import NextAuth, { NextAuthOptions } from 'next-auth';

import { findAccount } from '@/lib/account';
import { SESSION_MAX_AGE } from '@/lib/session';


/**
 * NextAuthのオプション。
 *
 * ログインは `/admin/login` で行うため、プロバイダーは使用しない。NextAuth は、セッションの取得・更新とログアウトにのみ使用する。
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
  callbacks: {
    async jwt({ token, trigger, session }) {
      const account = token.userId ? await findAccount(token.userId) : null;
      token.isSudoer = account?.isSudoer ?? false;
      if (trigger === 'update') {
        token.mode = session?.user?.mode === 'root' ? 'root' : 'user';
      }
      if (!token.isSudoer) {
        token.mode = 'user';
      }
      return token;
    },
    async session({ session, token }) {
      if (session?.user) {
        session.user.mode = token.mode;
        session.user.isSudoer = token.isSudoer;
      }
      return session;
    },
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
