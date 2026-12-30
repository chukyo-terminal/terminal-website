// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { cache } from 'react';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { getToken } from 'next-auth/jwt';

import { findAccount } from '@/lib/account';
import { logger } from '@/lib/logger';
import { getAdministratorIds, loadOrganization } from '@/lib/organization';

import type { JWT } from 'next-auth/jwt';
import type { Account } from '@/lib/account';


/**
 * 管理画面の権限。
 *
 * - `member`: 在籍中の会員。記事を執筆できる
 * - `admin`: 管理者（LDAP の役員と、サイト運用部署の会員）。すべての管理機能を利用できる
 */
export type Permission = 'member' | 'admin';


/**
 * 組織の情報を読み込めず、管理者かどうかを判定できない場合に表示するメッセージ。
 */
export const ORGANIZATION_ERROR = '組織の情報を読み込めませんでした。時間をおいて再度お試しください。';


/**
 * 管理者の権限がない場合に表示するメッセージ。
 */
export const ADMIN_REQUIRED_ERROR = 'この操作を行う権限がありません。';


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
 * 現在ログインしているユーザーを取得する。
 *
 * トークンの内容は発行した時点のものなので、管理画面を利用できるかどうかは、毎回データベースで確認する
 * （ページの表示中は、同じリクエストの中で結果を使い回す）。
 *
 * @returns ユーザー。ログインしていない場合や、管理画面を利用できない場合は `null`
 */
export const getCurrentAccount = cache(async (): Promise<Account | null> => {
  const token = await getRequestToken();
  return token?.userId ? await findAccount(token.userId) : null;
});


/**
 * ユーザーが管理者（LDAP の役員か、サイト運用部署の会員）かどうかを判定する。
 *
 * @param account - ユーザー
 * @param options - `isFresh` が `true` の場合は、組織の情報を読み込み直して判定する（操作の権限の判定で指定する）
 * @returns 管理者の場合は `true`
 * @throws 組織の情報を LDAP から取得できない場合
 */
export async function isAdministrator(account: Account, options: { isFresh?: boolean } = {}): Promise<boolean> {
  if (account.memberId === null) {
    return false;
  }
  return getAdministratorIds(await loadOrganization(options)).has(account.memberId);
}


/**
 * 現在ログインしているユーザーに、管理者向けの表示をするかどうかを判定する。
 *
 * 表示を切り替えるためのもので、組織の情報を読み込めない場合は `false` を返す。アクセス制限には `checkPermission` と `requirePermission` を使うこと。
 *
 * @returns 管理者向けの表示をする場合は `true`
 */
export async function shouldShowAdminFeatures(): Promise<boolean> {
  const account = await getCurrentAccount();
  if (!account) {
    return false;
  }
  try {
    return await isAdministrator(account);
  } catch (e) {
    logger.error({ err: e }, 'Failed to load organization from LDAP');
    return false;
  }
}


/**
 * Server Actionなどのサーバー側の処理から、現在のリクエストの認可状態を検証する。
 *
 * Server Actionは、ページとは別に直接呼び出すことができるため、Proxyによるページのアクセス制限に頼らず、処理ごとにこの関数で検証すること。
 *
 * @param permission - 必要な権限
 * @returns 権限がない場合は利用者に表示するメッセージ、権限がある場合は `null`
 */
export async function checkPermission(permission: Permission): Promise<string | null> {
  const account = await getCurrentAccount();
  if (!account) {
    return 'ログインしてください。';
  }
  if (permission === 'member') {
    return null;
  }
  try {
    return await isAdministrator(account, { isFresh: true }) ? null : ADMIN_REQUIRED_ERROR;
  } catch (e) {
    logger.error({ err: e }, 'Failed to load organization from LDAP');
    return ORGANIZATION_ERROR;
  }
}


/**
 * 管理画面のページを表示する権限を検証し、権限がない場合は他のページに転送する。
 *
 * Proxy はトークンの内容しか確認しないため、管理画面のすべてのページの先頭で呼び出すこと。
 *
 * @param permission - 必要な権限
 * @returns ログインしているユーザー
 */
export async function requirePermission(permission: Permission): Promise<Account> {
  const account = await getCurrentAccount();
  if (!account) {
    redirect('/admin/login');
  }
  if (permission === 'admin' && !(await shouldShowAdminFeatures())) {
    redirect('/admin/control');
  }
  return account;
}


/**
 * 現在ログインしているユーザーのIDを取得する。
 *
 * @returns ユーザーID。ログインしていない場合や、管理画面を利用できない場合は `null`
 */
export async function getCurrentUserId(): Promise<number | null> {
  const account = await getCurrentAccount();
  return account?.id ?? null;
}
