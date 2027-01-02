// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { notifyPostPublication } from '@/utils/post-notification';
import { tweetPostPublication } from '@/utils/post-tweet';

import type { PublishedPost } from '@/utils/post-notification';
import type { TweetResult } from '@/utils/post-tweet';


/**
 * 記事が公開されたことを、Discord と Twitter で告知する。
 *
 * 公開が確定してから（トランザクションの完了後に）呼び出すこと。告知に失敗しても、呼び出し元の処理は続ける。
 *
 * @param post - 公開した記事
 * @returns Twitter への投稿の結果
 */
export async function announcePostPublication(post: PublishedPost): Promise<TweetResult> {
  const [tweetResult] = await Promise.all([tweetPostPublication(post), notifyPostPublication(post)]);
  return tweetResult;
}
