// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { eq } from 'drizzle-orm';

import { postsTable } from '@/db/schema';
import { ORGANIZATION_ERROR, getCurrentAccount, isAdministrator } from '@/lib/auth';
import { db } from '@/lib/drizzle';
import { logger } from '@/lib/logger';

import type { Account } from '@/lib/account';


/**
 * 記事を編集する権限を検証した結果。
 */
export type PostPermission =
  | {
    ok: true;
    account: Account;
    /** 管理者かどうか（公開済みの記事の設定など、管理者だけが変更できる項目の判定に使う） */
    isAdmin: boolean;
  }
  | { ok: false; error: string };


/**
 * 記事を編集する権限を検証する。編集できるのは、記事の著者と管理者だけ。
 *
 * Server Action から参照されるため、ページのコンポーネントの中ではなく、モジュールの直下に置くこと。
 *
 * @param postId - 投稿ID
 * @returns 検証の結果。編集できない場合は利用者に表示するメッセージ
 */
export async function checkPostPermission(postId: number): Promise<PostPermission> {
  const account = await getCurrentAccount();
  if (!account) {
    return { ok: false, error: 'ログインしてください。' };
  }
  const post = await db
    .select({ authorId: postsTable.authorId })
    .from(postsTable)
    .where(eq(postsTable.id, postId))
    .limit(1)
    .then((rows) => rows.at(0));
  if (!post) {
    return { ok: false, error: '投稿が見つかりませんでした。' };
  }
  const isAuthor = post.authorId === account.id;
  try {
    const isAdmin = await isAdministrator(account, { isFresh: true });
    return isAuthor || isAdmin
      ? { ok: true, account, isAdmin }
      : { ok: false, error: 'この記事を編集する権限がありません。' };
  } catch (e) {
    logger.error({ err: e }, 'Failed to load organization from LDAP');
    // 著者であれば、管理者かどうかを判定できなくても執筆は続けられるようにする
    return isAuthor ? { ok: true, account, isAdmin: false } : { ok: false, error: ORGANIZATION_ERROR };
  }
}
