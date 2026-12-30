// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import Badge from '@/components/elements/badge';

import { CONTACT_STATUS_BADGES } from '../_lib/contact';

import type { JSX } from 'react';
import type { ContactStatus } from '../_lib/contact';


/**
 * お問い合わせの対応状況を表すバッジ。
 *
 * 対応中で返信が必要な場合（問い合わせ者から返信が届いている場合）は、「要返信」のバッジも表示する。
 * 未対応のお問い合わせは常に返信が必要なため、「要返信」のバッジは表示しない。
 *
 * @param properties - プロパティ
 * @returns バッジ
 */
export default function ContactStatusBadge({ status, needsReply }: {
  status: ContactStatus;
  needsReply: boolean;
}): JSX.Element {
  const badge = CONTACT_STATUS_BADGES[status];
  return (
    <>
      <Badge className={badge.className}>{badge.label}</Badge>
      {needsReply && status === 'in-progress' && (
        <Badge className="border-sky-500/60 bg-sky-500/10 text-sky-300">要返信</Badge>
      )}
    </>
  );
}
