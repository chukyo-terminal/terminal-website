import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { getToken } from 'next-auth/jwt';

import { findAccount } from '@/lib/account';

import type { JWT } from 'next-auth/jwt';
import type { Account } from '@/lib/account';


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
 * 現在のリクエストでログインしているユーザーと、そのモードを取得する。
 *
 * トークンの内容は発行した時点のものなので、管理画面を利用できるかどうかと上級管理者であるかどうかは、毎回データベースで確認する。
 *
 * @returns ログインしているユーザーとモード。ログインしていない場合や、管理画面を利用できない場合は `null`
 */
async function getLogin(): Promise<{ account: Account; mode: 'user' | 'root' } | null> {
  const token = await getRequestToken();
  const account = token?.userId ? await findAccount(token.userId) : null;
  return account && { account, mode: token?.mode ?? 'user' };
}


/**
 * Server Actionなどのサーバー側の処理から、現在のリクエストの認可状態を検証する。
 *
 * Server Actionは、ページとは別に直接呼び出すことができるため、Proxyによるページのアクセス制限に頼らず、処理ごとにこの関数で検証すること。
 *
 * @param mode - 必要な権限。`'root'` の場合は上級管理者モードでのログインを必要とする
 * @returns 権限がない場合は利用者に表示するメッセージ、権限がある場合は `null`
 */
export async function checkPermission(mode: 'user' | 'root'): Promise<string | null> {
  const login = await getLogin();
  if (!login) {
    return 'ログインしてください。';
  }
  if (mode === 'root' && !(login.mode === 'root' && login.account.isSudoer)) {
    return 'この操作を行う権限がありません。';
  }
  return null;
}


/**
 * 管理画面のページを表示する権限を検証し、権限がない場合は他のページに転送する。
 *
 * Proxy はトークンの内容しか確認しないため、管理画面のすべてのページの先頭で呼び出すこと。
 *
 * @param mode - 必要な権限。`'root'` の場合は上級管理者モードでのログインを必要とする
 */
export async function requirePermission(mode: 'user' | 'root'): Promise<void> {
  const login = await getLogin();
  // 上級管理者でなくなった場合は、一般管理者のモードでログインし直させる
  if (!login || (login.mode === 'root' && !login.account.isSudoer)) {
    redirect('/admin/login');
  }
  if (mode === 'root' && login.mode !== 'root') {
    redirect('/admin/control');
  }
}


/**
 * 現在ログインしているユーザーのIDを取得する。
 *
 * @returns ユーザーID。ログインしていない場合や、管理画面を利用できない場合は `null`
 */
export async function getCurrentUserId(): Promise<number | null> {
  const login = await getLogin();
  return login?.account.id ?? null;
}
