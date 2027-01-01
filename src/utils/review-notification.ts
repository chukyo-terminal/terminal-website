// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { logger } from '@/lib/logger';
import { postDiscordWebhook } from '@/utils/discord';
import { REVIEW_STAGE_LABELS } from '@/utils/review';
import { getSiteUrl } from '@/utils/site-url';

import type { Organization } from '@/lib/organization';
import type { ReviewStage } from '@/utils/review';


/**
 * 埋め込みの色。
 */
const REVIEW_REQUEST_COLOR = 0xF5_9E_0B;


/**
 * Discord の埋め込みのタイトルの最大文字数。
 */
const DISCORD_TITLE_MAX_LENGTH = 256;


/**
 * Discord の埋め込みの項目の値の最大文字数。
 */
const DISCORD_FIELD_MAX_LENGTH = 1024;


/**
 * メンションする最大の人数（本文を Discord の上限の2000文字に収めるため）。
 */
const MAX_MENTIONS = 80;


/**
 * 記事のレビューの依頼を、現在の段階の承認者に向けて Discord に通知する。
 *
 * 承認できる人のうち、Discord のアカウントを連携している人にはメンションする。
 * 通知に失敗しても、呼び出し元の処理は続ける。
 *
 * @param organization - 組織
 * @param request - 依頼
 */
export async function notifyReviewRequest(
  organization: Pick<Organization, 'memberNames' | 'discordUserIds'>,
  request: {
    id: number;
    postTitle: string;
    authorName: string;
    /** 担当課の名前（組織運営に関する記事の場合は `null`） */
    divisionName: string | null;
    stage: ReviewStage;
    /** 現在の段階で承認できる人の会員ID */
    reviewerIds: readonly string[];
  },
): Promise<void> {
  const webhookUrl = process.env.DISCORD_REVIEW_WEBHOOK;
  if (!webhookUrl) {
    return;
  }
  const { id, postTitle, authorName, divisionName, stage, reviewerIds } = request;
  const discordUserIds = reviewerIds
    .map((reviewerId) => organization.discordUserIds.get(reviewerId))
    .filter((userId) => userId !== undefined)
    .slice(0, MAX_MENTIONS);
  const reviewerNames = reviewerIds
    .map((reviewerId) => organization.memberNames.get(reviewerId) ?? reviewerId)
    .join('、');
  const siteUrl = getSiteUrl();
  try {
    await postDiscordWebhook(webhookUrl, {
      // 埋め込みの中のメンションは通知されないため、本文に書く
      content: discordUserIds.map((userId) => `<@${userId}>`).join(' ') || undefined,
      embeds: [{
        author: { name: '記事のレビュー依頼' },
        title: postTitle.slice(0, DISCORD_TITLE_MAX_LENGTH),
        url: siteUrl ? new URL(`/admin/control/reviews/${id}`, siteUrl).href : undefined,
        fields: [
          { name: '執筆者', value: authorName, inline: true },
          ...(divisionName ? [{ name: '担当課', value: divisionName, inline: true }] : []),
          {
            name: `承認者（${REVIEW_STAGE_LABELS[stage]}）`,
            // 依頼した後に承認者がいなくなった場合も、空の値は Discord に拒否されるため補う
            value: reviewerNames.slice(0, DISCORD_FIELD_MAX_LENGTH) || 'なし',
          },
        ],
        color: REVIEW_REQUEST_COLOR,
      }],
      allowed_mentions: { users: discordUserIds },
    });
  } catch (e) {
    logger.error({ err: e }, 'Failed to notify review request');
  }
}
