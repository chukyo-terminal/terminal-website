// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import Badge from '@/components/elements/badge';
import { formatDateTime } from '@/utils/date';

import { POST_STATUS_BADGES, PRIVATE_BADGE } from '../_lib/post-status';

import type { JSX } from 'react';
import type { PostStatus } from '../_lib/post-status';


/**
 * 記事の公開状態を表すバッジ。
 *
 * @param properties - プロパティ
 * @returns バッジ
 */
export function PostStatusBadge({ status }: { status: PostStatus }): JSX.Element {
  const badge = POST_STATUS_BADGES[status];
  return <Badge className={badge.className}>{badge.label}</Badge>;
}


/**
 * 記事が非公開に設定されていることを表すバッジ。
 *
 * @returns バッジ
 */
export function PrivateBadge(): JSX.Element {
  return <Badge className={PRIVATE_BADGE.className}>{PRIVATE_BADGE.label}</Badge>;
}


/**
 * 公開が予約されていることを表すバッジ。
 *
 * @param properties - プロパティ
 * @returns バッジ
 */
export function ScheduledBadge({ scheduledAt, isSentence = false }: {
  scheduledAt: Date;
  /** 「…に公開」と、文にして表示するかどうか */
  isSentence?: boolean;
}): JSX.Element {
  return (
    <Badge className="border-blue-500/60 text-blue-200">
      予約中: {formatDateTime(scheduledAt)}{isSentence && ' に公開'}
    </Badge>
  );
}
