// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { logger } from '@/lib/logger';
import { getSiteUrl } from '@/utils/site-url';
import { composePostTweet, toTweetByline } from '@/utils/tweet-text';
import { createTweet, getTwitterConfig } from '@/utils/twitter';
import { getTwitterAccessToken } from '@/utils/twitter-connection';

import type { PublishedPost } from '@/utils/post-notification';


/**
 * Twitter への投稿の結果。
 *
 * - `posted`: 投稿した
 * - `skipped`: 投稿の対象ではない（アカウントを連携していない場合など）
 * - `failed`: 投稿できなかった
 */
export type TweetResult = 'posted' | 'skipped' | 'failed';


/**
 * 記事が公開されたことを Twitter に投稿する。
 *
 * 公開が確定してから（トランザクションの完了後に）呼び出すこと。投稿に失敗しても、呼び出し元の処理は続ける。
 * 応答がなかった場合も投稿されている可能性があるため、二重に投稿しないよう、再試行はしない。
 *
 * @param post - 公開した記事
 * @returns 投稿の結果
 */
export async function tweetPostPublication(post: PublishedPost): Promise<TweetResult> {
  const config = getTwitterConfig();
  if (!config) {
    return 'skipped';
  }
  try {
    const accessToken = await getTwitterAccessToken(config);
    if (accessToken === null) {
      return 'skipped';
    }
    const siteUrl = getSiteUrl();
    if (!siteUrl) {
      throw new Error('The site URL is not configured. Set NEXT_PUBLIC_APP_URL.');
    }
    const tweetId = await createTweet(config, accessToken, composePostTweet({
      title: post.title,
      description: post.description,
      byline: toTweetByline({ name: post.authorName, twitterUsername: post.authorTwitterUsername }),
      url: new URL(`/posts/${post.year}/${post.slug}`, siteUrl).href,
    }));
    logger.info({ tweetId }, 'Posted the publication to Twitter');
    return 'posted';
  } catch (e) {
    logger.error({ err: e }, 'Failed to post the publication to Twitter');
    return 'failed';
  }
}
