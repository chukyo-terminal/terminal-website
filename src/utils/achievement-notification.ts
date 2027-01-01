// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { logger } from '@/lib/logger';
import { formatDateString } from '@/utils/date';
import { DISCORD_DESCRIPTION_MAX_LENGTH, DISCORD_TITLE_MAX_LENGTH, postDiscordWebhook } from '@/utils/discord';
import { getSiteUrl } from '@/utils/site-url';


/**
 * 埋め込みの色。
 */
const ACHIEVEMENT_PUBLICATION_COLOR = 0xFA_CC_15;


/**
 * 公開を通知する実績。
 */
export type PublishedAchievement = {
  id: number;
  title: string;
  description: string | null;
  /** 設定日（YYYY-MM-DD） */
  date: string;
  /** 関連記事（設定していない場合や、公開ページに表示されていない場合は `null`） */
  post: { title: string; path: string } | null;
};


/**
 * 実績が公開されたことを Discord に通知する。通知に失敗しても、呼び出し元の処理は続ける。
 *
 * @param achievement - 公開した実績
 */
export async function notifyAchievementPublication(achievement: PublishedAchievement): Promise<void> {
  const webhookUrl = process.env.DISCORD_POST_WEBHOOK;
  if (!webhookUrl) {
    return;
  }
  const { id, title, description, date, post } = achievement;
  const siteUrl = getSiteUrl();
  try {
    await postDiscordWebhook(webhookUrl, {
      embeds: [{
        author: { name: '活動実績が公開されました' },
        title: title.slice(0, DISCORD_TITLE_MAX_LENGTH),
        url: siteUrl ? new URL(`/achievements#achievement-${id}`, siteUrl).href : undefined,
        description: description?.slice(0, DISCORD_DESCRIPTION_MAX_LENGTH) || undefined,
        fields: [
          { name: '日付', value: formatDateString(date), inline: true },
          ...(post
            ? [{
              name: '関連記事',
              value: [
                post.title.slice(0, DISCORD_TITLE_MAX_LENGTH),
                ...(siteUrl ? [new URL(post.path, siteUrl).href] : []),
              ].join('\n'),
            }]
            : []),
        ],
        color: ACHIEVEMENT_PUBLICATION_COLOR,
      }],
    });
  } catch (e) {
    logger.error({ err: e }, 'Failed to notify achievement publication');
  }
}
