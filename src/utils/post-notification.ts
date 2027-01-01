// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { logger } from '@/lib/logger';
import { postDiscordWebhook } from '@/utils/discord';
import { getSiteUrl } from '@/utils/site-url';


/**
 * 埋め込みの色。
 */
const POST_PUBLICATION_COLOR = 0x10_B9_81;


/**
 * Discord の埋め込みのタイトルの最大文字数。
 */
const DISCORD_TITLE_MAX_LENGTH = 256;


/**
 * Discord の埋め込みの説明の最大文字数。
 */
const DISCORD_DESCRIPTION_MAX_LENGTH = 4096;


/**
 * 公開を通知する記事。
 */
export type PublishedPost = {
  title: string;
  description: string | null;
  slug: string;
  /** 公開年度 */
  year: number;
  /** 公開ページに表示する執筆者の名前 */
  authorName: string;
  publishedAt: Date;
};


/**
 * 記事が公開されたことを Discord に通知する。
 *
 * 公開が確定してから（トランザクションの完了後に）呼び出すこと。通知に失敗しても、呼び出し元の処理は続ける。
 *
 * @param post - 公開した記事
 */
export async function notifyPostPublication(post: PublishedPost): Promise<void> {
  const webhookUrl = process.env.DISCORD_POST_WEBHOOK;
  if (!webhookUrl) {
    return;
  }
  const siteUrl = getSiteUrl();
  try {
    await postDiscordWebhook(webhookUrl, {
      embeds: [{
        author: { name: '記事が公開されました' },
        title: post.title.slice(0, DISCORD_TITLE_MAX_LENGTH),
        url: siteUrl ? new URL(`/posts/${post.year}/${post.slug}`, siteUrl).href : undefined,
        description: post.description?.slice(0, DISCORD_DESCRIPTION_MAX_LENGTH) || undefined,
        fields: [{ name: '執筆者', value: post.authorName, inline: true }],
        timestamp: post.publishedAt.toISOString(),
        color: POST_PUBLICATION_COLOR,
      }],
    });
  } catch (e) {
    logger.error({ err: e }, 'Failed to notify post publication');
  }
}
