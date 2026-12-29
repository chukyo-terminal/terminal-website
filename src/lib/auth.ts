import { cookies, headers } from 'next/headers';

import { getToken } from 'next-auth/jwt';

import { findAccount } from '@/lib/account';

import type { JWT } from 'next-auth/jwt';


/**
 * 現在のリクエストの NextAuth のトークンを取得する。
 *
 * @returns トークン。ログインしていない場合は `null`
 */
async function getRequestToken(): Promise<JWT | null> {
  const request = { cookies: await cookies(), headers: Object.fromEntries(await headers()) };
  return await getToken({
    req: request as unknown as Parameters<typeof getToken>[0]['req'],
    secret: process.env.NEXTAUTH_SECRET,
  });
}


/**
 * Server Actionなどのサーバー側の処理から、現在のリクエストの認可状態を検証する。
 *
 * Server Actionは、ページとは別に直接呼び出すことができるため、Proxyによるページのアクセス制限に頼らず、処理ごとにこの関数で検証すること。
 * トークンの内容は発行した時点のものなので、管理画面を利用できるかどうかと上級管理者であるかどうかは、毎回データベースで確認する。
 *
 * @param mode - 必要な権限。`'root'` の場合は上級管理者モードでのログインを必要とする
 * @returns 権限がない場合は利用者に表示するメッセージ、権限がある場合は `null`
 */
export async function checkPermission(mode: 'user' | 'root'): Promise<string | null> {
  const token = await getRequestToken();
  const account = token?.userId ? await findAccount(token.userId) : null;
  if (!account) {
    return 'ログインしてください。';
  }
  if (mode === 'root' && !(token?.mode === 'root' && account.isSudoer)) {
    return 'この操作を行う権限がありません。';
  }
  return null;
}


/**
 * 現在ログインしているユーザーのIDを取得する。
 *
 * @returns ユーザーID。ログインしていない場合や、管理画面を利用できない場合は `null`
 */
export async function getCurrentUserId(): Promise<number | null> {
  const token = await getRequestToken();
  const account = token?.userId ? await findAccount(token.userId) : null;
  return account?.id ?? null;
}
