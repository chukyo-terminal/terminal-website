// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getValkey } from '@/lib/valkey';

import {
  consumeContactSession, createContactSession, deleteContactSession, getContactSession, isContactSessionToken,
  releaseContactMailCooldown, reserveContactMailQuota, restoreContactSession,
} from './contact-session';


vi.mock(import('@/lib/valkey'));


const NOW = new Date('2026-11-17T00:00:00Z');
const EMAIL = 'taro@example.com';


/**
 * `contact-session.ts` が使うコマンドだけを、メモリ上で再現した Valkey。
 */
class FakeValkey {
  readonly entries = new Map<string, { value: string; expiresAt: number }>();

  /**
   * 有効期限が過ぎていない値を読み取る。
   *
   * 各コマンドの途中にほかのコマンドが割り込まないよう、同期的に処理する。
   */
  private read(key: string): string | null {
    const entry = this.entries.get(key);
    return entry && entry.expiresAt > Date.now() ? entry.value : null;
  }

  async get(key: string): Promise<string | null> {
    return this.read(key);
  }

  async getdel(key: string): Promise<string | null> {
    const value = this.read(key);
    this.entries.delete(key);
    return value;
  }

  async del(key: string): Promise<void> {
    this.entries.delete(key);
  }

  async set(key: string, value: string, unit: 'EX' | 'PXAT', time: number, condition?: 'NX'): Promise<'OK' | null> {
    if (condition === 'NX' && this.read(key) !== null) {
      return null;
    }
    this.entries.set(key, { value, expiresAt: unit === 'EX' ? Date.now() + time * 1000 : time });
    return 'OK';
  }

  multi() {
    const results: [null, number][] = [];
    const transaction = {
      incr: (key: string) => {
        const current = this.read(key);
        const count = Number(current) + 1;
        const expiresAt = current === null ? Infinity : this.entries.get(key)!.expiresAt;
        this.entries.set(key, { value: String(count), expiresAt });
        results.push([null, count]);
        return transaction;
      },
      expire: (key: string, seconds: number, _condition: 'NX') => {
        const entry = this.entries.get(key)!;
        const isSet = entry.expiresAt === Infinity;
        if (isSet) {
          entry.expiresAt = Date.now() + seconds * 1000;
        }
        results.push([null, Number(isSet)]);
        return transaction;
      },
      exec: async () => results,
    };
    return transaction;
  }
}


let valkey: FakeValkey;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  valkey = new FakeValkey();
  vi.mocked(getValkey).mockReturnValue(valkey as unknown as ReturnType<typeof getValkey>);
  return () => vi.useRealTimers();
});


describe('入力用 URL', () => {
  it('発行したトークンから、24時間だけメールアドレスを取得できる', async () => {
    const { token, expiresAt } = await createContactSession(EMAIL);

    expect(isContactSessionToken(token)).toBe(true);
    expect(expiresAt).toEqual(new Date('2026-11-18T00:00:00Z'));
    vi.setSystemTime(expiresAt.getTime() - 1);
    expect(await getContactSession(token)).toEqual({ email: EMAIL, expiresAt });
    vi.setSystemTime(expiresAt);
    expect(await getContactSession(token)).toBeNull();
  });

  it('保存するキーに、トークンをそのまま含めない', async () => {
    const { token } = await createContactSession(EMAIL);

    expect([...valkey.entries.keys()].join('\n')).not.toContain(token);
  });

  it('1回しか使用できない', async () => {
    const { token } = await createContactSession(EMAIL);

    const results = await Promise.all([consumeContactSession(token), consumeContactSession(token)]);

    expect(results.filter((result) => result !== null)).toHaveLength(1);
    expect(await getContactSession(token)).toBeNull();
  });

  it('使用済みにした後に、元の有効期限のまま戻せる', async () => {
    const { token } = await createContactSession(EMAIL);
    const session = await consumeContactSession(token);
    vi.setSystemTime(new Date('2026-11-17T12:00:00Z'));

    await restoreContactSession(token, session!);

    expect(await getContactSession(token)).toEqual(session);
  });

  it('有効期限が過ぎたものは、戻さない', async () => {
    const { token } = await createContactSession(EMAIL);
    const session = await consumeContactSession(token);
    vi.setSystemTime(session!.expiresAt);

    await restoreContactSession(token, session!);

    expect(valkey.entries.size).toBe(0);
  });

  it('削除すると、使用できなくなる', async () => {
    const { token } = await createContactSession(EMAIL);

    await deleteContactSession(token);

    expect(await getContactSession(token)).toBeNull();
  });

  it.each([undefined, null, '', 'a'.repeat(42), 'a'.repeat(44), `${'a'.repeat(42)}/`, ['a'.repeat(43)]])(
    '形式が正しくないトークンでは、Valkey に問い合わせない: %j',
    async (token) => {
      expect(await getContactSession(token)).toBeNull();
      expect(await consumeContactSession(token)).toBeNull();
      expect(getValkey).not.toHaveBeenCalled();
    },
  );

  it.each(['{', '{}', '{"email":1,"expiresAt":1}'])('保存した値を読み取れなければ null を返す: %s', async (value) => {
    const { token } = await createContactSession(EMAIL);
    const [key] = valkey.entries.keys();
    valkey.entries.set(key, { value, expiresAt: Infinity });

    expect(await getContactSession(token)).toBeNull();
  });
});


describe('入力用 URL の送信の制限', () => {
  it('同じメールアドレスには、60秒経つまで再送できない', async () => {
    expect(await reserveContactMailQuota(EMAIL)).toBe('ok');
    vi.advanceTimersByTime(59_999);
    expect(await reserveContactMailQuota(EMAIL)).toBe('cooldown');
    vi.advanceTimersByTime(1);
    expect(await reserveContactMailQuota(EMAIL)).toBe('ok');
  });

  it('大文字・小文字を変えても制限を回避できず、ほかのメールアドレスには影響しない', async () => {
    await reserveContactMailQuota(EMAIL);

    expect(await reserveContactMailQuota('Taro@Example.com')).toBe('cooldown');
    expect(await reserveContactMailQuota('hanako@example.com')).toBe('ok');
  });

  it('1時間に6回目からは送信できず、最初の送信から1時間経つと送信できる', async () => {
    const results: string[] = [];
    for (let count = 0; count < 6; count++) {
      results.push(await reserveContactMailQuota(EMAIL));
      vi.advanceTimersByTime(60_000);
    }

    expect(results).toEqual(['ok', 'ok', 'ok', 'ok', 'ok', 'limit']);
    vi.setSystemTime(NOW.getTime() + 60 * 60 * 1000);
    expect(await reserveContactMailQuota(EMAIL)).toBe('ok');
  });

  it('送信に失敗したときはすぐに再送できるが、回数の制限は回避できない', async () => {
    const results: string[] = [];
    for (let count = 0; count < 6; count++) {
      results.push(await reserveContactMailQuota(EMAIL));
      await releaseContactMailCooldown(EMAIL);
    }

    expect(results).toEqual(['ok', 'ok', 'ok', 'ok', 'ok', 'limit']);
  });

  it('メールアドレスを、そのまま保存しない', async () => {
    await reserveContactMailQuota(EMAIL);

    expect(JSON.stringify([...valkey.entries])).not.toContain('taro');
  });
});
