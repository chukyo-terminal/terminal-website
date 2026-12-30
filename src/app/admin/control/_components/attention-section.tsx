import { ReviewProgress } from '../reviews/_components/review-status';
import ContactStatusBadge from '../contact/_components/contact-status-badge';
import { formatDateTime, formatRelativeTime } from '../posts/_lib/date-format';
import { Item, ItemList } from './item-list';

import type { JSX } from 'react';
import type { ReviewListItem } from '@/utils/post-review';
import type { ContactListItem } from '../contact/_lib/contact';
import type { OverduePost, UnpublishedPost, UnrepliedPost } from '../_lib/dashboard-queries';


/**
 * 対応が必要なもの。
 */
export type AttentionItems = {
  /** ログインしているユーザーの承認を待っている依頼 */
  reviews: ReviewListItem[];
  /** 差し戻された自分の記事 */
  rejectedPosts: UnpublishedPost[];
  /** 承認されたが、公開も予約もしていない自分の記事 */
  approvedPosts: UnpublishedPost[];
  /** 公開予約の時刻を過ぎても公開されていない記事 */
  overduePosts: OverduePost[];
  /** 返信が必要なお問い合わせ */
  contacts: ContactListItem[];
  /** 返信していないコメントがある記事 */
  unrepliedPosts: UnrepliedPost[];
  /** お問い合わせの受信メールを確認できなかった理由（確認できている場合は `null`） */
  mailSyncError: string | null;
};


/**
 * 基準日時からの経過時間。
 *
 * @param properties - プロパティ
 * @returns 経過時間
 */
function RelativeTime({ label, date, now }: { label: string; date: Date; now: Date }): JSX.Element {
  return (
    <span>
      {label}{' '}
      <time dateTime={date.toISOString()} title={formatDateTime(date)}>{formatRelativeTime(date, now)}</time>
    </span>
  );
}


/**
 * 対応が必要なものを、種類ごとにまとめた一覧。1件もない種類は表示しない。
 *
 * @param properties - プロパティ
 * @returns 対応が必要なものの一覧
 */
export default function AttentionSection({ items, isComplete, now }: {
  items: AttentionItems;
  /** すべての種類を確認できたかどうか（確認できていない場合は、対応が必要なものがないとは表示しない） */
  isComplete: boolean;
  /** 相対時刻の基準日時 */
  now: Date;
}): JSX.Element | null {
  const groups: { title: string; isWarning?: boolean; items: JSX.Element[] }[] = [
    {
      title: '承認待ちのレビュー',
      items: items.reviews.map((review) => (
        <Item key={review.id} href={`/admin/control/reviews/${review.id}`} title={review.postTitle}>
          <span>{review.authorName}</span>
          <RelativeTime label="依頼" date={review.requestedAt} now={now} />
          <ReviewProgress route={review.route} stage={review.stage} status={review.status} />
        </Item>
      )),
    },
    {
      title: '差し戻された記事',
      items: items.rejectedPosts.map(({ id, title, review }) => (
        <Item key={id} href={`/admin/control/posts/${id}`} title={title}>
          {review?.rejection && (
            <p className="line-clamp-2 min-w-0 break-words">
              <span className="text-gray-300">{review.rejection.userName}</span>: {review.rejection.comment}
            </p>
          )}
        </Item>
      )),
    },
    {
      title: '公開できる記事',
      items: items.approvedPosts.map(({ id, title, updatedAt }) => (
        <Item key={id} href={`/admin/control/posts/${id}`} title={title}>
          <RelativeTime label="更新" date={updatedAt} now={now} />
        </Item>
      )),
    },
    {
      title: '予約時刻を過ぎた記事',
      isWarning: true,
      items: items.overduePosts.map(({ id, title, authorName, scheduledPublishAt }) => (
        <Item key={id} href={`/admin/control/posts/${id}`} title={title}>
          <span>{authorName}</span>
          <span>
            予約 <time dateTime={scheduledPublishAt.toISOString()}>{formatDateTime(scheduledPublishAt)}</time>
          </span>
        </Item>
      )),
    },
    {
      title: '要返信のお問い合わせ',
      items: items.contacts.map((contact) => (
        <Item
          key={contact.id}
          href={`/admin/control/contact/${contact.id}`}
          title={contact.subject}
          badges={<ContactStatusBadge status={contact.status} needsReply={false} />}
        >
          <span>{contact.name}</span>
          <RelativeTime label="受信" date={contact.lastActivityAt} now={now} />
          <span>{contact.assignee ? `担当: ${contact.assignee.name}` : '担当者なし'}</span>
        </Item>
      )),
    },
    {
      title: '未返信のコメント',
      items: items.unrepliedPosts.map(({ id, title, unrepliedCount }) => (
        <Item key={id} href={`/admin/control/posts/${id}/comments`} title={title}>
          <span>未返信 {unrepliedCount}件</span>
        </Item>
      )),
    },
    {
      title: '受信メールの確認エラー',
      isWarning: true,
      items: items.mailSyncError === null
        ? []
        : [<Item key="mail" href="/admin/control/contact" title={items.mailSyncError} />],
    },
  ].filter((group) => group.items.length > 0);

  if (groups.length === 0 && !isComplete) {
    return null;
  }
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">対応が必要なもの</h2>
      {groups.length === 0 ? (
        <p className="text-sm text-gray-400">対応が必要なものはありません。</p>
      ) : (
        <div className="divide-y divide-gray-700 overflow-hidden rounded-lg border border-gray-700">
          {groups.map((group) => (
            <section
              key={group.title}
              className={
                'grid divide-y divide-gray-800 '
                + 'md:grid-cols-[15rem_minmax(0,1fr)] md:divide-x md:divide-y-0'
              }
            >
              <h3
                className={
                  'flex items-start justify-between gap-3 bg-gray-900/40 px-4 py-3 text-sm font-medium '
                  + (group.isWarning ? 'text-amber-300' : 'text-gray-300')
                }
              >
                {group.title}
                <span className="shrink-0 tabular-nums">{group.items.length}件</span>
              </h3>
              <ItemList items={group.items} />
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
