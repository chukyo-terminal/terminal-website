// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getImapConfig, getMailboxKey, isImapConfigured } from './imap';


beforeEach(() => {
  for (const name of ['PORT', 'SECURE', 'PASSWORD', 'MAILBOX', 'POLL_INTERVAL']) {
    vi.stubEnv(`IMAP_${name}`, undefined);
  }
  vi.stubEnv('IMAP_HOST', 'imap.example.com');
  vi.stubEnv('IMAP_USER', 'contact@example.com');
});


describe('getImapConfig', () => {
  it('省略した項目は、既定値にする', () => {
    expect(getImapConfig()).toEqual({
      host: 'imap.example.com',
      port: 993,
      secure: true,
      auth: { user: 'contact@example.com', pass: '' },
      mailbox: 'INBOX',
      pollInterval: 60_000,
    });
  });

  it('設定した値を使う', () => {
    vi.stubEnv('IMAP_PORT', '1143');
    vi.stubEnv('IMAP_SECURE', 'false');
    vi.stubEnv('IMAP_MAILBOX', 'Contact');
    vi.stubEnv('IMAP_POLL_INTERVAL', '0');

    expect(getImapConfig()).toMatchObject({ port: 1143, secure: false, mailbox: 'Contact', pollInterval: 0 });
  });

  it('TLS を使用しない場合の、既定のポート番号は143', () => {
    vi.stubEnv('IMAP_SECURE', 'false');

    expect(getImapConfig()?.port).toBe(143);
  });

  it('数値として正しくない値は、既定値にする', () => {
    vi.stubEnv('IMAP_PORT', '-1');
    vi.stubEnv('IMAP_POLL_INTERVAL', 'often');

    expect(getImapConfig()).toMatchObject({ port: 993, pollInterval: 60_000 });
  });

  it.each(['IMAP_HOST', 'IMAP_USER'])('必須の項目がなければ、設定されていないものとして扱う: %s', (name) => {
    vi.stubEnv(name, ' ');

    expect(getImapConfig()).toBeNull();
    expect(isImapConfigured()).toBe(false);
  });
});


describe('getMailboxKey', () => {
  it('接続先やメールボックスが変わると、別のキーになる', () => {
    const config = getImapConfig()!;

    expect(getMailboxKey(config)).toBe('contact@example.com@imap.example.com:993/INBOX');
    expect(getMailboxKey({ ...config, mailbox: 'Contact' })).not.toBe(getMailboxKey(config));
  });
});
