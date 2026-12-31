// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getCurrentAccount, isAdministrator, ORGANIZATION_ERROR } from '@/lib/auth';
import { db } from '@/lib/drizzle';

import { checkPostPermission } from './post-permission';

import type { Account } from '@/lib/account';


vi.mock(import('@/lib/auth'), async (importOriginal) => ({
  ...(await importOriginal()),
  getCurrentAccount: vi.fn(),
  isAdministrator: vi.fn(),
}));


const ACCOUNT: Account = { id: 1, memberId: '14', name: '会員' };


/**
 * データベースにある投稿を設定する。
 *
 * @param rows - 投稿
 */
function setPosts(...rows: { authorId: number }[]): void {
  const query = { from: () => query, where: () => query, limit: async () => rows };
  vi.spyOn(db, 'select').mockReturnValue(query as unknown as ReturnType<typeof db.select>);
}


beforeEach(() => {
  vi.mocked(getCurrentAccount).mockReset().mockResolvedValue(ACCOUNT);
  vi.mocked(isAdministrator).mockReset().mockResolvedValue(false);
});


describe('checkPostPermission', () => {
  it('著者は編集できる', async () => {
    setPosts({ authorId: 1 });

    expect(await checkPostPermission(5)).toEqual({ ok: true, account: ACCOUNT, isAdmin: false });
  });

  it('管理者は、ほかの人の記事を編集できる', async () => {
    setPosts({ authorId: 2 });
    vi.mocked(isAdministrator).mockResolvedValue(true);

    expect(await checkPostPermission(5)).toEqual({ ok: true, account: ACCOUNT, isAdmin: true });
    expect(isAdministrator).toHaveBeenCalledExactlyOnceWith(ACCOUNT, { isFresh: true });
  });

  it('著者でも管理者でもなければ、編集できない', async () => {
    setPosts({ authorId: 2 });

    expect(await checkPostPermission(5)).toEqual({ ok: false, error: 'この記事を編集する権限がありません。' });
  });

  it('ログインしていない場合や、投稿がない場合は、編集できない', async () => {
    setPosts();
    expect(await checkPostPermission(5)).toEqual({ ok: false, error: '投稿が見つかりませんでした。' });

    vi.mocked(getCurrentAccount).mockResolvedValue(null);
    expect(await checkPostPermission(5)).toEqual({ ok: false, error: 'ログインしてください。' });
  });

  it('管理者かどうかを判定できない場合は、著者だけが、管理者ではないものとして編集できる', async () => {
    vi.mocked(isAdministrator).mockRejectedValue(new Error('timeout'));

    setPosts({ authorId: 1 });
    expect(await checkPostPermission(5)).toEqual({ ok: true, account: ACCOUNT, isAdmin: false });

    setPosts({ authorId: 2 });
    expect(await checkPostPermission(5)).toEqual({ ok: false, error: ORGANIZATION_ERROR });
  });
});
