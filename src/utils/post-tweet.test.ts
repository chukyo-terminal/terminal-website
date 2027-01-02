// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { tweetPostPublication } from './post-tweet';
import { getTwitterAccessToken } from './twitter-connection';


vi.mock('./twitter-connection', () => ({ getTwitterAccessToken: vi.fn() }));


const POST = {
  title: '記事', description: '記事の説明', slug: 'sample-post', year: 2026, authorName: '執筆 一郎',
  authorTwitterUsername: 'author', publishedAt: new Date('2027-01-01T09:00:00.000Z'),
};

const fetchMock = vi.fn<typeof fetch>();


beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(Response.json({ data: { id: '10' } }, { status: 201 }));
  vi.mocked(getTwitterAccessToken).mockReset().mockResolvedValue('access');
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('TWITTER_CLIENT_ID', 'id');
  vi.stubEnv('TWITTER_CLIENT_SECRET', 'secret');
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://example.com');
});


describe('tweetPostPublication', () => {
  it('公開ページへのリンクを付けて投稿する', async () => {
    await expect(tweetPostPublication(POST)).resolves.toBe('posted');

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(JSON.parse(fetchMock.mock.calls[0][1]?.body as string)).toEqual({
      text: '【記事公開】\n「記事」\n記事の説明\nby @author\nhttps://example.com/posts/2026/sample-post',
    });
  });

  it('API の設定がなければ、投稿しない', async () => {
    vi.stubEnv('TWITTER_CLIENT_ID', undefined);

    await expect(tweetPostPublication(POST)).resolves.toBe('skipped');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('アカウントを連携していなければ、投稿しない', async () => {
    vi.mocked(getTwitterAccessToken).mockResolvedValue(null);

    await expect(tweetPostPublication(POST)).resolves.toBe('skipped');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('投稿に失敗しても、公開の処理を止めず、再試行しない', async () => {
    fetchMock.mockRejectedValue(new Error('network'));
    await expect(tweetPostPublication(POST)).resolves.toBe('failed');
    expect(fetchMock).toHaveBeenCalledOnce();

    vi.mocked(getTwitterAccessToken).mockRejectedValue(new Error('expired'));
    await expect(tweetPostPublication(POST)).resolves.toBe('failed');
  });

  it('サイトの URL が設定されていなければ、リンクのない投稿をしない', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', undefined);

    await expect(tweetPostPublication(POST)).resolves.toBe('failed');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
