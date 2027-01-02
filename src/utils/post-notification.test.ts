// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { notifyPostPublication } from './post-notification';


const POST = {
  title: '記事', description: '記事の説明', slug: 'sample-post', year: 2026, authorName: '執筆 一郎',
  authorTwitterUsername: null, publishedAt: new Date('2027-01-01T09:00:00.000Z'),
};

const fetchMock = vi.fn<typeof fetch>();


/**
 * Discord に送信した埋め込みを返す。
 *
 * @returns 送信した埋め込み
 */
function getSentEmbed(): Record<string, unknown> {
  expect(fetchMock).toHaveBeenCalledOnce();
  const payload = JSON.parse(fetchMock.mock.calls[0][1]?.body as string) as { embeds: Record<string, unknown>[] };
  return payload.embeds[0];
}


beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('DISCORD_POST_WEBHOOK', 'https://discord.example/post');
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://example.com');
});


describe('notifyPostPublication', () => {
  it('公開ページへのリンクを付けて通知する', async () => {
    await notifyPostPublication(POST);

    expect(fetchMock.mock.calls[0][0]).toBe('https://discord.example/post');
    expect(getSentEmbed()).toMatchObject({
      title: '記事',
      url: 'https://example.com/posts/2026/sample-post',
      description: '記事の説明',
      fields: [{ name: '執筆者', value: '執筆 一郎' }],
      timestamp: '2027-01-01T09:00:00.000Z',
    });
  });

  it('説明がなければ、説明を省略する', async () => {
    await notifyPostPublication({ ...POST, description: null });

    expect(getSentEmbed()).not.toHaveProperty('description');
  });

  it('タイトルと説明が長くても、Discord の上限に収める', async () => {
    await notifyPostPublication({ ...POST, title: 'あ'.repeat(300), description: 'い'.repeat(5000) });

    const embed = getSentEmbed();
    expect(embed.title).toHaveLength(256);
    expect(embed.description).toHaveLength(4096);
  });

  it('通知先が設定されていなければ、何も送信しない', async () => {
    vi.stubEnv('DISCORD_POST_WEBHOOK', undefined);

    await notifyPostPublication(POST);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('通知に失敗しても、公開の処理を止めない', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    await expect(notifyPostPublication(POST)).resolves.toBeUndefined();

    fetchMock.mockRejectedValueOnce(new Error('network'));
    await expect(notifyPostPublication(POST)).resolves.toBeUndefined();
  });
});
