// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { cookies } from 'next/headers';

import { describe, expect, it, vi } from 'vitest';

import { getOrCreateVisitorId, getVisitorId } from './visitor';


vi.mock(import('next/headers'));


const VISITOR_ID = '0b6c1d2e-3f40-4a5b-8c6d-7e8f90a1b2c3';


/**
 * リクエストの Cookie を設定する。
 *
 * @param value - 訪問者IDの Cookie の値（保存されていない場合は `undefined`）
 * @returns Cookie を保存する関数のモック
 */
function setVisitorCookie(value: string | undefined) {
  const set = vi.fn<(name: string, value: string, options: object) => void>();
  const store = { get: () => (value === undefined ? undefined : { name: 'visitor_id', value }), set };
  vi.mocked(cookies).mockResolvedValue(store as unknown as Awaited<ReturnType<typeof cookies>>);
  return set;
}


describe('getVisitorId', () => {
  it('保存された訪問者IDを、小文字に揃えて返す', async () => {
    setVisitorCookie(VISITOR_ID.toUpperCase());

    expect(await getVisitorId()).toBe(VISITOR_ID);
  });

  it.each([undefined, '', 'admin', `${VISITOR_ID}'`])('正しい値が保存されていなければ null を返す: %j', async (value) => {
    setVisitorCookie(value);

    expect(await getVisitorId()).toBeNull();
  });
});


describe('getOrCreateVisitorId', () => {
  it('保存されている場合は、同じ値を保存し直して有効期限を延長する', async () => {
    const set = setVisitorCookie(VISITOR_ID);

    expect(await getOrCreateVisitorId()).toBe(VISITOR_ID);
    expect(set).toHaveBeenCalledExactlyOnceWith('visitor_id', VISITOR_ID, expect.objectContaining({
      httpOnly: true, sameSite: 'lax', maxAge: 365 * 24 * 60 * 60,
    }));
  });

  it('保存されていない場合は、新しく発行して保存する', async () => {
    const set = setVisitorCookie('invalid');

    const visitorId = await getOrCreateVisitorId();

    expect(visitorId).toMatch(/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/);
    expect(set.mock.calls[0][1]).toBe(visitorId);
  });

  it.each([
    ['production', true],
    ['development', false],
  ])('Cookie の secure 属性: %s → %s', async (environment, secure) => {
    vi.stubEnv('NODE_ENV', environment);
    const set = setVisitorCookie(undefined);

    await getOrCreateVisitorId();

    expect(set.mock.calls[0][2]).toMatchObject({ secure });
  });
});
