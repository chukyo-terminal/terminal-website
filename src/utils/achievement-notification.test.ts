// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { notifyAchievementPublication } from './achievement-notification';
import { formatDateString } from './date';


const ACHIEVEMENT = {
  id: 5, title: '実績', description: '実績の説明', date: '2026-12-31',
  post: { title: '記事', path: '/posts/2026/sample-post' },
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


describe('notifyAchievementPublication', () => {
  it('実績と関連記事へのリンクを付けて通知する', async () => {
    await notifyAchievementPublication(ACHIEVEMENT);

    expect(fetchMock.mock.calls[0][0]).toBe('https://discord.example/post');
    expect(getSentEmbed()).toMatchObject({
      title: '実績',
      url: 'https://example.com/achievements#achievement-5',
      description: '実績の説明',
      fields: [
        { name: '日付', value: formatDateString('2026-12-31') },
        { name: '関連記事', value: '記事\nhttps://example.com/posts/2026/sample-post' },
      ],
    });
  });

  it('説明と関連記事がなければ省略する', async () => {
    await notifyAchievementPublication({ ...ACHIEVEMENT, description: null, post: null });

    const embed = getSentEmbed();
    expect(embed).not.toHaveProperty('description');
    expect(embed.fields).toHaveLength(1);
  });

  it('説明が長くても、Discord の上限に収める', async () => {
    await notifyAchievementPublication({ ...ACHIEVEMENT, description: 'あ'.repeat(5000) });

    expect(getSentEmbed().description).toHaveLength(4096);
  });

  it('通知先が設定されていなければ、何も送信しない', async () => {
    vi.stubEnv('DISCORD_POST_WEBHOOK', undefined);

    await notifyAchievementPublication(ACHIEVEMENT);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('通知に失敗しても、追加の処理を止めない', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    await expect(notifyAchievementPublication(ACHIEVEMENT)).resolves.toBeUndefined();

    fetchMock.mockRejectedValueOnce(new Error('network'));
    await expect(notifyAchievementPublication(ACHIEVEMENT)).resolves.toBeUndefined();
  });
});
