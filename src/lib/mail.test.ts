// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { createTransport } from 'nodemailer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getMailDomain, getMailFromAddress, isMailConfigured, sendMail } from './mail';


vi.mock(import('nodemailer'));


const MESSAGE = { to: { name: '太郎', address: 'taro@example.com' }, subject: '件名', text: '本文' };

const transporter = { sendMail: vi.fn<(message: object) => Promise<void>>(), close: vi.fn<() => void>() };


beforeEach(() => {
  for (const name of ['SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASSWORD', 'MAIL_REPLY_TO']) {
    vi.stubEnv(name, undefined);
  }
  vi.stubEnv('SMTP_HOST', 'smtp.example.com');
  vi.stubEnv('MAIL_FROM', 'Terminal (開発) <Contact@Example.com>');
  transporter.sendMail.mockReset().mockResolvedValue();
  transporter.close.mockReset();
  vi.mocked(createTransport).mockReturnValue(transporter as unknown as ReturnType<typeof createTransport>);
});


describe('sendMail', () => {
  it('送信元を名前とアドレスに分けて送信し、接続を閉じる', async () => {
    await sendMail(MESSAGE);

    expect(transporter.sendMail).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      ...MESSAGE, from: { name: 'Terminal (開発)', address: 'Contact@Example.com' }, replyTo: undefined,
    }));
    expect(transporter.close).toHaveBeenCalledOnce();
  });

  it.each([
    ['contact@example.com', { name: '', address: 'contact@example.com' }],
    ['<contact@example.com>', { name: '', address: 'contact@example.com' }],
    ['"Terminal, CuT" <contact@example.com>', { name: 'Terminal, CuT', address: 'contact@example.com' }],
  ])('返信先を読み取る: %s', async (value, expected) => {
    vi.stubEnv('MAIL_REPLY_TO', value);

    await sendMail(MESSAGE);

    expect(transporter.sendMail.mock.calls[0][0]).toMatchObject({ replyTo: expected });
  });

  it('SMTP の設定の既定値を、TLS の使用に応じて変える', async () => {
    await sendMail(MESSAGE);
    vi.stubEnv('SMTP_SECURE', 'true');
    vi.stubEnv('SMTP_USER', 'user');
    vi.stubEnv('SMTP_PASSWORD', 'password');
    await sendMail(MESSAGE);

    expect(vi.mocked(createTransport).mock.calls.map(([options]) => options)).toEqual([
      expect.objectContaining({ port: 587, secure: false, auth: undefined }),
      expect.objectContaining({ port: 465, secure: true, auth: { user: 'user', pass: 'password' } }),
    ]);
  });

  it('送信に失敗しても、接続を閉じる', async () => {
    transporter.sendMail.mockRejectedValue(new Error('rejected'));

    await expect(sendMail(MESSAGE)).rejects.toThrow('rejected');
    expect(transporter.close).toHaveBeenCalledOnce();
  });

  it('送信設定がなければ、エラーにする', async () => {
    vi.stubEnv('SMTP_HOST', undefined);

    expect(isMailConfigured()).toBe(false);
    await expect(sendMail(MESSAGE)).rejects.toThrow('Mail is not configured');
  });
});


describe('送信元のアドレス', () => {
  it('アドレスは小文字で、ドメインは設定したまま返す', () => {
    expect(getMailFromAddress()).toBe('contact@example.com');
    expect(getMailDomain()).toBe('Example.com');
  });

  it('設定がなければ、ドメインは localhost とする', () => {
    vi.stubEnv('MAIL_FROM', undefined);

    expect(getMailFromAddress()).toBeNull();
    expect(getMailDomain()).toBe('localhost');
  });
});
