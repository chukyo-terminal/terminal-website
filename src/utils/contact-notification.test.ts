// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { notifyContactReply, notifyNewContact } from './contact-notification';


const CONTACT = { id: 5, name: '太郎', email: 'taro@example.com', subject: '質問', content: '本文' };

const fetchMock = vi.fn<typeof fetch>();


/**
 * Discord に送信した埋め込みを返す。
 *
 * @returns 埋め込み
 */
function getSentEmbed(): Record<string, unknown> {
  expect(fetchMock).toHaveBeenCalledOnce();
  const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string) as { embeds: Record<string, unknown>[] };
  return body.embeds[0];
}


beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('DISCORD_FORM_WEBHOOK', 'https://discord.example/webhook');
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://example.com');
});


describe('notifyNewContact', () => {
  it('管理画面へのリンクを付けて通知する', async () => {
    await notifyNewContact(CONTACT);

    expect(fetchMock.mock.calls[0][0]).toBe('https://discord.example/webhook');
    expect(getSentEmbed()).toMatchObject({
      title: '質問', description: '本文', url: 'https://example.com/admin/control/contact/5',
    });
  });

  it('長い本文は、Discord の上限に収まるように省略する', async () => {
    await notifyNewContact({ ...CONTACT, content: 'あ'.repeat(10_000) });

    expect(getSentEmbed().description).toBe(`${'あ'.repeat(4000)}…`);
  });

  it('通知先が設定されていなければ、何も送信しない', async () => {
    vi.stubEnv('DISCORD_FORM_WEBHOOK', undefined);

    await notifyNewContact(CONTACT);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('通知に失敗しても、お問い合わせの処理を止めない', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    await expect(notifyNewContact(CONTACT)).resolves.toBeUndefined();

    fetchMock.mockRejectedValueOnce(new Error('network'));
    await expect(notifyNewContact(CONTACT)).resolves.toBeUndefined();
  });
});


describe('notifyContactReply', () => {
  it('件名に「Re: 」を付け、Discord の上限の256文字に収める', async () => {
    await notifyContactReply({ contactId: 5, name: '太郎', contactSubject: 'あ'.repeat(300), content: '本文' });

    expect(getSentEmbed().title).toBe(`Re: ${'あ'.repeat(252)}`);
  });
});
