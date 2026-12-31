// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { NextRequest } from 'next/server';

import { encode } from 'next-auth/jwt';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { proxy } from './proxy';

import type { JWT } from 'next-auth/jwt';


const SECRET = 'test-secret';


/**
 * リクエストを処理し、転送先を返す。
 *
 * @param path - パス
 * @param options - リクエストの内容と、セッションのトークン（ログインしていない場合は省略する）
 * @returns 転送先のパス。そのまま表示する場合は `null`
 */
async function getRedirectPath(
  path: string,
  options: { method?: string; headers?: Record<string, string>; token?: JWT } = {},
): Promise<string | null> {
  const request = new NextRequest(new URL(path, 'http://localhost:3000'), {
    method: options.method, headers: options.headers,
  });
  if (options.token) {
    request.cookies.set('next-auth.session-token', await encode({ token: options.token, secret: SECRET }));
  }
  const response = await proxy(request);
  return response.headers.get('location')?.replace('http://localhost:3000', '') ?? null;
}


beforeEach(() => {
  vi.stubEnv('NEXTAUTH_SECRET', SECRET);
  vi.stubEnv('NEXTAUTH_URL', 'http://localhost:3000');
});


describe('proxy', () => {
  it('ログインしていれば、管理画面を表示する', async () => {
    expect(await getRedirectPath('/admin/control/posts', { token: { sub: '1', userId: 1 } })).toBeNull();
  });

  it.each([
    ['/admin/control', '/admin/login?next=%2Fadmin%2Fcontrol'],
    ['/admin/control/posts?q=a&sort=title', '/admin/login?next=%2Fadmin%2Fcontrol%2Fposts%3Fq%3Da%26sort%3Dtitle'],
    ['/admin/control/posts?_rsc=abc', '/admin/login?next=%2Fadmin%2Fcontrol%2Fposts'],
  ])('ログインしていなければ、元のページに戻れるログインの URL に転送する: %s', async (path, expected) => {
    expect(await getRedirectPath(path)).toBe(expected);
  });

  it('ユーザーIDのないトークンは、ログインしていないものとして扱う', async () => {
    expect(await getRedirectPath('/admin/control', { token: { sub: '1', email: 'a@example.com' } }))
      .toBe('/admin/login?next=%2Fadmin%2Fcontrol');
  });

  it.each(['/admin/login', '/admin/controls'])('管理画面のほかのページは転送しない: %s', async (path) => {
    expect(await getRedirectPath(path)).toBeNull();
  });

  it('Server Action は転送せず、ページの表示に見せかけたヘッダーでは素通りさせない', async () => {
    const headers = { 'Next-Action': 'id' };

    expect(await getRedirectPath('/admin/control', { method: 'POST', headers })).toBeNull();
    expect(await getRedirectPath('/admin/control', { method: 'GET', headers })).not.toBeNull();
  });
});
