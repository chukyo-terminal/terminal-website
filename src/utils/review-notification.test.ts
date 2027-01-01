// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { notifyReviewRequest } from './review-notification';


const ORGANIZATION = {
  memberNames: new Map([['1', '課長 太郎'], ['2', '課長 花子']]),
  discordUserIds: new Map([['1', '80351110224678912'], ['3', '80351110224678913']]),
};

const REQUEST = {
  id: 5, postTitle: '記事', authorName: '執筆 一郎', divisionName: 'システム課', stage: 'division' as const,
  reviewerIds: ['1', '2'],
};

const fetchMock = vi.fn<typeof fetch>();


/**
 * Discord に送信した内容を返す。
 *
 * @returns 送信した内容
 */
function getSentPayload(): Record<string, unknown> {
  expect(fetchMock).toHaveBeenCalledOnce();
  return JSON.parse(fetchMock.mock.calls[0][1]?.body as string) as Record<string, unknown>;
}


beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('DISCORD_REVIEW_WEBHOOK', 'https://discord.example/review');
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://example.com');
});


describe('notifyReviewRequest', () => {
  it('承認者のうち、Discord を連携している人だけにメンションする', async () => {
    await notifyReviewRequest(ORGANIZATION, REQUEST);

    expect(fetchMock.mock.calls[0][0]).toBe('https://discord.example/review');
    expect(getSentPayload()).toMatchObject({
      content: '<@80351110224678912>',
      allowed_mentions: { users: ['80351110224678912'] },
      embeds: [{
        title: '記事',
        url: 'https://example.com/admin/control/reviews/5',
        fields: [
          { name: '執筆者', value: '執筆 一郎' },
          { name: '担当課', value: 'システム課' },
          { name: '承認者（課長）', value: '課長 太郎、課長 花子' },
        ],
      }],
    });
  });

  it('連携している承認者がいなければ、メンションなしで通知する', async () => {
    await notifyReviewRequest(ORGANIZATION, { ...REQUEST, reviewerIds: ['2'] });

    const payload = getSentPayload();
    expect(payload).not.toHaveProperty('content');
    expect(payload.allowed_mentions).toEqual({ users: [] });
  });

  it('承認者が多くても、Discord の上限に収める', async () => {
    const reviewerIds = Array.from({ length: 300 }, (_, index) => `member-${index}`);
    const discordUserIds = new Map(reviewerIds.map((id, index) => [
      id, `${10_000_000_000_000_000_000n + BigInt(index)}`,
    ]));
    await notifyReviewRequest({ ...ORGANIZATION, discordUserIds }, { ...REQUEST, stage: 'site', reviewerIds });

    const payload = getSentPayload() as {
      content: string; allowed_mentions: { users: string[] }; embeds: { fields: { value: string }[] }[];
    };
    expect(payload.content.length).toBeLessThanOrEqual(2000);
    expect(payload.allowed_mentions.users).toHaveLength(80);
    expect(payload.embeds[0].fields.at(-1)?.value).toHaveLength(1024);
  });

  it('承認者がいなければ、「なし」と表示する', async () => {
    await notifyReviewRequest(ORGANIZATION, { ...REQUEST, reviewerIds: [] });

    expect(getSentPayload()).toMatchObject({ embeds: [{ fields: [{}, {}, { value: 'なし' }] }] });
  });

  it('通知先が設定されていなければ、何も送信しない', async () => {
    vi.stubEnv('DISCORD_REVIEW_WEBHOOK', undefined);

    await notifyReviewRequest(ORGANIZATION, REQUEST);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('通知に失敗しても、依頼の処理を止めない', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    await expect(notifyReviewRequest(ORGANIZATION, REQUEST)).resolves.toBeUndefined();

    fetchMock.mockRejectedValueOnce(new Error('network'));
    await expect(notifyReviewRequest(ORGANIZATION, REQUEST)).resolves.toBeUndefined();
  });
});
