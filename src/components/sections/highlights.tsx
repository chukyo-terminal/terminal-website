import Link from 'next/link';

import { desc } from 'drizzle-orm';
import { ArrowRight, FileText, Trophy } from 'lucide-react';

import { achievementsTable, publishedPostsView } from '@/db/schema';
import { db } from '@/lib/drizzle';
import { formatDateString, formatJstDate, getFiscalYear } from '@/utils/date';

import type { LucideIcon } from 'lucide-react';
import type { JSX, ReactNode } from 'react';


/**
 * トップページに表示する件数。
 */
const HIGHLIGHT_COUNT = 3;


/**
 * カードに表示する項目。
 */
type HighlightItem = {
  id: number;
  href: string;
  title: string;
  description: string | null;
  /** `time` 要素の `dateTime` 属性に設定する値 */
  dateTime: string;
  /** 表示する日付 */
  dateLabel: string;
};


/**
 * 一覧の見出しと、一覧ページへの誘導。
 */
type HighlightGroup = {
  icon: LucideIcon;
  title: string;
  href: string;
  linkLabel: string;
  emptyMessage: string;
};


const ACHIEVEMENT_GROUP: HighlightGroup = {
  icon: Trophy,
  title: '活動実績',
  href: '/achievements',
  linkLabel: '活動実績の一覧',
  emptyMessage: '表示できる活動実績はありません。',
};


const POST_GROUP: HighlightGroup = {
  icon: FileText,
  title: '最新の投稿',
  href: '/posts',
  linkLabel: '投稿の一覧',
  emptyMessage: '公開中の記事はありません。',
};


/**
 * 最新の活動実績を取得する。
 *
 * @returns 日付の新しい順に並べた活動実績
 */
async function selectLatestAchievements(): Promise<HighlightItem[]> {
  const rows = await db
    .select({
      id: achievementsTable.id,
      title: achievementsTable.title,
      description: achievementsTable.description,
      date: achievementsTable.date,
    })
    .from(achievementsTable)
    .orderBy(desc(achievementsTable.date), desc(achievementsTable.id))
    .limit(HIGHLIGHT_COUNT);

  return rows.map((row) => ({
    id: row.id,
    href: `/achievements#achievement-${row.id}`,
    title: row.title,
    description: row.description,
    dateTime: row.date,
    dateLabel: formatDateString(row.date),
  }));
}


/**
 * 最新の公開記事を取得する。
 *
 * @returns 公開日時の新しい順に並べた記事
 */
async function selectLatestPosts(): Promise<HighlightItem[]> {
  const rows = await db
    .select({
      id: publishedPostsView.id,
      slug: publishedPostsView.slug,
      title: publishedPostsView.title,
      description: publishedPostsView.description,
      publishedAt: publishedPostsView.publishedAt,
    })
    .from(publishedPostsView)
    .orderBy(desc(publishedPostsView.publishedAt), desc(publishedPostsView.id))
    .limit(HIGHLIGHT_COUNT);

  return rows.flatMap((row) => (row.publishedAt
    ? [{
      id: row.id,
      href: `/posts/${getFiscalYear(row.publishedAt)}/${row.slug}`,
      title: row.title,
      description: row.description,
      dateTime: row.publishedAt.toISOString(),
      dateLabel: formatJstDate(row.publishedAt),
    }]
    : []));
}


/**
 * 項目を取得する。失敗してもトップページ全体は表示できるよう、エラーを記録して `null` を返す。
 *
 * @param select - 項目を取得する関数
 * @returns 取得した項目。失敗した場合は `null`
 */
async function selectOrNull(select: () => Promise<HighlightItem[]>): Promise<HighlightItem[] | null> {
  try {
    return await select();
  } catch (e) {
    console.error('Failed to load highlights:', e);
    return null;
  }
}


/**
 * 一覧の見出しと内容。
 *
 * @param properties - プロパティ
 * @returns 一覧の要素
 */
function HighlightSection({ group, children }: { group: HighlightGroup; children: ReactNode }): JSX.Element {
  const Icon = group.icon;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="space-y-4">
          <h2 className="flex items-center text-4xl font-bold text-emerald-400">
            <Icon className="mr-2 h-8 w-8" aria-hidden />
            {group.title}
          </h2>
          <div className="h-1 w-20 rounded bg-emerald-400" />
        </div>
        <Link href={group.href} className="inline-flex items-center py-1 text-emerald-300 hover:underline">
          {group.linkLabel}
          <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
        </Link>
      </div>
      {children}
    </div>
  );
}


/**
 * 項目のカードを並べる。
 *
 * @param properties - プロパティ
 * @returns カードの一覧、または項目がないことを示すメッセージ
 */
function HighlightCards({ items, emptyMessage }: {
  items: HighlightItem[] | null;
  emptyMessage: string;
}): JSX.Element {
  if (items === null) {
    return <p className="text-gray-400">読み込めませんでした。時間をおいて再度お試しください。</p>;
  }
  if (items.length === 0) {
    return <p className="text-gray-400">{emptyMessage}</p>;
  }

  return (
    <ul className="grid gap-4 md:grid-cols-3 md:gap-6">
      {items.map((item) => (
        <li key={item.id} className="min-w-0">
          <Link
            href={item.href}
            className={
              'group block h-full space-y-2 rounded-lg border border-gray-700 bg-gray-800 p-5 '
              + 'transition-colors hover:border-emerald-500/60'
            }
          >
            <time dateTime={item.dateTime} className="block text-sm text-gray-400">{item.dateLabel}</time>
            <h3 className="line-clamp-2 break-words text-lg font-bold group-hover:text-emerald-300">{item.title}</h3>
            {item.description && (
              <p className="line-clamp-3 break-words text-sm leading-relaxed text-gray-300">{item.description}</p>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}


/**
 * 最新の活動実績と投稿。
 *
 * @returns 活動実績と投稿の要素
 */
export default async function Highlights(): Promise<JSX.Element> {
  const [achievements, posts] = await Promise.all([
    selectOrNull(selectLatestAchievements),
    selectOrNull(selectLatestPosts),
  ]);

  return (
    <div className="space-y-20">
      <HighlightSection group={ACHIEVEMENT_GROUP}>
        <HighlightCards items={achievements} emptyMessage={ACHIEVEMENT_GROUP.emptyMessage} />
      </HighlightSection>
      <HighlightSection group={POST_GROUP}>
        <HighlightCards items={posts} emptyMessage={POST_GROUP.emptyMessage} />
      </HighlightSection>
    </div>
  );
}


/**
 * 活動実績と投稿を読み込んでいる間の表示。
 *
 * @returns 見出しと、カードの位置を示す要素
 */
export function HighlightsFallback(): JSX.Element {
  return (
    <div className="space-y-20" aria-busy>
      {[ACHIEVEMENT_GROUP, POST_GROUP].map((group) => (
        <HighlightSection key={group.href} group={group}>
          <div className="grid gap-4 md:grid-cols-3 md:gap-6" aria-hidden>
            {Array.from({ length: HIGHLIGHT_COUNT }, (_, index) => (
              <div
                key={index}
                className="h-40 rounded-lg border border-gray-700 bg-gray-800 motion-safe:animate-pulse"
              />
            ))}
          </div>
        </HighlightSection>
      ))}
    </div>
  );
}
