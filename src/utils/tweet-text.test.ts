// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { TWEET_MAX_LENGTH, composePostTweet, getTweetLength, toTweetByline } from './tweet-text';


const POST = {
  title: '記事', description: '記事の説明', byline: 'by @author', url: 'https://example.com/posts/2026/sample-post',
};


describe('getTweetLength', () => {
  it('半角文字を1、全角文字と絵文字を2と数える', () => {
    expect(getTweetLength('abc 123\n')).toBe(8);
    expect(getTweetLength('あア漢「」')).toBe(10);
    expect(getTweetLength('🎉')).toBe(2);
  });

  it('URL は、長さにかかわらず23と数える', () => {
    expect(getTweetLength(`https://example.com/${'a'.repeat(200)}`)).toBe(23);
    expect(getTweetLength('あ https://a.jp い')).toBe(2 + 1 + 23 + 1 + 2);
  });

  it('https:// のないドメイン名も、URL として数える', () => {
    expect(getTweetLength('a.jp')).toBe(23);
  });

  it('結合文字は、合成してから数える', () => {
    expect(getTweetLength('か\u3099')).toBe(2);
  });
});


describe('toTweetByline', () => {
  it('Twitter を連携していれば、メンションにする', () => {
    expect(toTweetByline({ name: '執筆 一郎', twitterUsername: 'author' })).toBe('by @author');
  });

  it('Twitter を連携していなければ、名前にする', () => {
    expect(toTweetByline({ name: '執筆 一郎', twitterUsername: null })).toBe('by 執筆 一郎');
    expect(getTweetLength(toTweetByline({ name: '名'.repeat(100), twitterUsername: null }))).toBeLessThanOrEqual(53);
  });
});


describe('composePostTweet', () => {
  it('タイトル・説明・執筆者・URL を含める', () => {
    expect(composePostTweet(POST)).toBe(
      '【記事公開】\n「記事」\n記事の説明\nby @author\nhttps://example.com/posts/2026/sample-post',
    );
  });

  it('説明がなければ、行ごと省略する', () => {
    expect(composePostTweet({ ...POST, description: null })).toBe(
      '【記事公開】\n「記事」\nby @author\nhttps://example.com/posts/2026/sample-post',
    );
  });

  it('長い説明は、上限まで使って省略する', () => {
    const text = composePostTweet({ ...POST, description: 'あ'.repeat(5000) });

    expect(getTweetLength(text)).toBeLessThanOrEqual(TWEET_MAX_LENGTH);
    expect(getTweetLength(text)).toBeGreaterThan(TWEET_MAX_LENGTH - 2);
    expect(text).toContain('あ…\nby @author\nhttps://example.com/posts/2026/sample-post');
  });

  it('タイトルが長ければ、説明を載せずにタイトルを省略する', () => {
    const text = composePostTweet({ ...POST, title: '題'.repeat(300) });

    expect(getTweetLength(text)).toBeLessThanOrEqual(TWEET_MAX_LENGTH);
    expect(text).not.toContain('記事の説明');
    expect(text).toContain('題…」\nby @author\nhttps://example.com/posts/2026/sample-post');
  });

  it('上限ちょうどの説明は、省略しない', () => {
    const space = TWEET_MAX_LENGTH - getTweetLength(composePostTweet({ ...POST, description: null })) - 1;

    expect(composePostTweet({ ...POST, description: 'a'.repeat(space) })).toContain(`\n${'a'.repeat(space)}\n`);
    expect(composePostTweet({ ...POST, description: 'a'.repeat(space + 1) })).toContain('a…\n');
  });

  it('複数のコードポイントを組み合わせた絵文字を、途中で切らない', () => {
    const text = composePostTweet({ ...POST, description: '👨‍👩‍👧'.repeat(100) });

    expect(text.split('\n', 3)[2].replaceAll('👨‍👩‍👧', '')).toBe('…');
  });
});
