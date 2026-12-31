// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { cookies, headers } from 'next/headers';

import { encode } from 'next-auth/jwt';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { findAccount } from './account';
import {
  ADMIN_REQUIRED_ERROR, checkPermission, getCurrentAccount, ORGANIZATION_ERROR, requirePermission,
  shouldShowAdminFeatures,
} from './auth';
import { loadOrganization } from './organization';
import { createOrganization, DEPARTMENTS } from './organization.fixture';
import { startSession } from './session';

import type { Account } from './account';


vi.mock(import('next/headers'));
vi.mock(import('./account'));
vi.mock(import('./organization'), async (importOriginal) => ({
  ...(await importOriginal()),
  loadOrganization: vi.fn(),
}));


const SECRET = 'test-secret';
const COOKIE_NAME = 'next-auth.session-token';

const cookieValues = new Map<string, string>();
const setCookie = vi.fn((name: string, value: string, _options: object) => cookieValues.set(name, value));


/**
 * ログインしているユーザーを設定する。
 *
 * @param memberId - 会員ID
 */
async function logIn(memberId: string | null): Promise<void> {
  const account: Account = { id: 1, memberId, name: '会員' };
  await startSession(account);
  vi.mocked(findAccount).mockImplementation(async (userId) => (userId === account.id ? account : null));
}


beforeEach(() => {
  vi.stubEnv('NEXTAUTH_SECRET', SECRET);
  vi.stubEnv('NEXTAUTH_URL', 'http://localhost:3000');
  vi.stubEnv('LDAP_SITE_DEPARTMENT', DEPARTMENTS.site);
  cookieValues.clear();
  setCookie.mockClear();
  vi.mocked(cookies).mockResolvedValue({
    getAll: () => [...cookieValues].map(([name, value]) => ({ name, value })),
    set: setCookie,
  } as unknown as Awaited<ReturnType<typeof cookies>>);
  vi.mocked(headers).mockResolvedValue(new Headers() as unknown as Awaited<ReturnType<typeof headers>>);
  vi.mocked(findAccount).mockReset().mockResolvedValue(null);
  vi.mocked(loadOrganization).mockReset().mockResolvedValue(createOrganization());
});


describe('getCurrentAccount', () => {
  it('startSession で始めたセッションから、ユーザーを取得する', async () => {
    await logIn('system-member');

    expect(await getCurrentAccount()).toEqual({ id: 1, memberId: 'system-member', name: '会員' });
    expect(setCookie).toHaveBeenCalledExactlyOnceWith(COOKIE_NAME, expect.any(String), expect.objectContaining({
      httpOnly: true, sameSite: 'lax', secure: false,
    }));
  });

  it('HTTPS のサイトでは、セッションの Cookie を HTTPS でのみ送信する', async () => {
    vi.stubEnv('NEXTAUTH_URL', 'https://example.com');

    await logIn('system-member');

    expect(setCookie).toHaveBeenCalledExactlyOnceWith(
      `__Secure-${COOKIE_NAME}`, expect.any(String), expect.objectContaining({ secure: true }),
    );
    expect(await getCurrentAccount()).not.toBeNull();
  });

  it('退会などで管理画面を利用できなくなったユーザーは、セッションが残っていても拒否する', async () => {
    await logIn('system-member');
    vi.mocked(findAccount).mockResolvedValue(null);

    expect(await getCurrentAccount()).toBeNull();
  });

  it('ログインしていないものとして扱う: Cookie がない', async () => {
    expect(await getCurrentAccount()).toBeNull();
    expect(findAccount).not.toHaveBeenCalled();
  });

  it.each([
    ['別の鍵で作られた', { token: { sub: '1', userId: 1 }, secret: 'other-secret' }],
    ['有効期限が過ぎた', { token: { sub: '1', userId: 1 }, secret: SECRET, maxAge: -3600 }],
    ['ユーザーIDがない（以前の Google でのログイン）', { token: { sub: '1', email: 'a@example.com' }, secret: SECRET }],
  ])('ログインしていないものとして扱う: トークンが、%s', async (_name, parameters) => {
    cookieValues.set(COOKIE_NAME, await encode(parameters));

    expect(await getCurrentAccount()).toBeNull();
    expect(findAccount).not.toHaveBeenCalled();
  });
});


describe('checkPermission', () => {
  it('ログインしていなければ、どの権限も認めない', async () => {
    expect(await checkPermission('member')).toBe('ログインしてください。');
    expect(await checkPermission('admin')).toBe('ログインしてください。');
  });

  it('会員には、執筆の権限だけを認める', async () => {
    await logIn('system-member');

    expect(await checkPermission('member')).toBeNull();
    expect(await checkPermission('admin')).toBe(ADMIN_REQUIRED_ERROR);
  });

  it.each(['president', 'site-a'])('役員とサイト運用部署の会員には、管理者の権限を認める: %s', async (memberId) => {
    await logIn(memberId);

    expect(await checkPermission('admin')).toBeNull();
  });

  it('会員と対応付いていないユーザーには、管理者の権限を認めない', async () => {
    await logIn(null);

    expect(await checkPermission('admin')).toBe(ADMIN_REQUIRED_ERROR);
  });

  it('役職を外れた人の権限が残らないよう、組織の情報を読み込み直して判定する', async () => {
    await logIn('president');

    await checkPermission('admin');

    expect(loadOrganization).toHaveBeenCalledExactlyOnceWith({ isFresh: true });
  });

  it('組織の情報を読み込めなければ、管理者の権限を認めず、執筆の権限には影響しない', async () => {
    await logIn('president');
    vi.mocked(loadOrganization).mockRejectedValue(new Error('timeout'));

    expect(await checkPermission('admin')).toBe(ORGANIZATION_ERROR);
    expect(await checkPermission('member')).toBeNull();
    expect(await shouldShowAdminFeatures()).toBe(false);
  });
});


describe('requirePermission', () => {
  it('権限があれば、ユーザーを返す', async () => {
    await logIn('president');

    expect(await requirePermission('admin')).toMatchObject({ memberId: 'president' });
  });

  it('ログインしていなければログインのページに、管理者でなければ管理画面のトップに転送する', async () => {
    await expect(requirePermission('member')).rejects.toMatchObject({
      digest: expect.stringContaining(';/admin/login;') as string,
    });

    await logIn('system-member');
    await expect(requirePermission('admin')).rejects.toMatchObject({
      digest: expect.stringContaining(';/admin/control;') as string,
    });
  });
});
