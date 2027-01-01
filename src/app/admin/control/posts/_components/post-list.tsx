// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import {
  CalendarDays, ExternalLink, FilePlus2, Images, MessageSquare, Plus, Share2, Tags, UserRound,
} from 'lucide-react';

import { EmptyState, NoResults } from '@/components/elements/empty-state';
import { FilterChips, FilterSelect, ResultCount, SearchInput } from '@/components/elements/list-filters';
import RelativeTime from '@/components/elements/relative-time';
import { PRIMARY_BUTTON_CLASS_NAME, SECONDARY_BUTTON_CLASS_NAME } from '@/styles/class-names';
import { formatDate } from '@/utils/date';

import { PostStatusBadge, PrivateBadge, ScheduledBadge } from './post-status-badge';
import { ReviewStatusBadge } from '../../reviews/_components/review-status';
import {
  DEFAULT_FILTERS, SORT_ORDERS, STATUS_FILTERS, countByStatus, filterAndSortPosts, hasActiveFilters,
  toSearchParameters,
} from '../_lib/post-list';

import type { JSX } from 'react';
import type { PostListFilters, PostListItem } from '../_lib/post-list';


/**
 * 新規投稿ページのパス。
 */
const NEW_POST_PATH = '/admin/control/posts/new';


/**
 * タグ管理ページのパス。
 */
const TAG_MANAGEMENT_PATH = '/admin/control/posts/tags';


/**
 * 画像管理ページのパス。
 */
const IMAGE_MANAGEMENT_PATH = '/admin/control/posts/images';


/**
 * Twitter連携ページのパス。
 */
const TWITTER_PATH = '/admin/control/twitter';


/**
 * 投稿の一覧の1件分。
 *
 * カード全体が編集画面へのリンクになる。タグは、クリックするとそのタグで絞り込む。
 *
 * @param properties - プロパティ
 * @returns 投稿の1件分
 */
function PostCard({
  post,
  isAdmin,
  now,
  onTagSelect,
}: {
  post: PostListItem;
  isAdmin: boolean;
  now: Date;
  onTagSelect: (slug: string) => void;
}): JSX.Element {
  const editPath = `/admin/control/posts/${post.id}`;
  return (
    <li
      className={
        'group relative rounded-lg border border-gray-800 bg-gray-900/40 p-4 transition-colors '
        + 'hover:border-emerald-500/50 hover:bg-gray-800/40 focus-within:border-emerald-500/60'
      }
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <PostStatusBadge status={post.status} />
            {post.isPrivate && <PrivateBadge />}
            {post.reviewStatus && <ReviewStatusBadge status={post.reviewStatus} />}
            {post.scheduledPublishAt && <ScheduledBadge scheduledAt={post.scheduledPublishAt} />}
          </div>
          <h2 className="text-lg leading-snug font-bold break-words text-gray-100 group-hover:text-emerald-300">
            {/* カード全体をクリックできるよう、リンクの当たり判定をカード全体に広げる */}
            <Link href={editPath} className="after:absolute after:inset-0 after:rounded-lg focus:outline-none">
              {post.title.trim() || <span className="text-gray-500">タイトル未設定</span>}
            </Link>
          </h2>
          {post.description && <p className="line-clamp-2 text-sm text-gray-400">{post.description}</p>}
          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
              {post.tags.map((tag) => (
                <button
                  key={tag.slug}
                  type="button"
                  title={`タグ「${tag.name}」で絞り込む`}
                  onClick={() => onTagSelect(tag.slug)}
                  className="relative z-10 text-emerald-300 hover:text-emerald-200 hover:underline"
                >
                  #{tag.name}
                </button>
              ))}
            </div>
          )}
        </div>
        {post.publicPath && (
          <a
            href={post.publicPath}
            target="_blank"
            rel="noopener noreferrer"
            title="公開ページを開く"
            aria-label={`「${post.title}」の公開ページを開く`}
            className={
              'relative z-10 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-gray-700 '
              + 'text-gray-400 hover:border-emerald-500/60 hover:text-emerald-300'
            }
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
        <span className="inline-flex items-center gap-1">
          <UserRound className="h-3.5 w-3.5" aria-hidden />
          {post.author.name}
        </span>
        <span className="inline-flex items-center gap-1">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden />
          {post.firstPublishedAt
            ? <>公開 <time dateTime={post.firstPublishedAt.toISOString()}>{formatDate(post.firstPublishedAt)}</time></>
            : '未公開'}
        </span>
        <span>
          更新{' '}
          <RelativeTime date={post.updatedAt} now={now} />
        </span>
        <span className="font-mono break-all text-gray-600">{post.slug}</span>
        {isAdmin && (
          <Link
            href={`${editPath}/comments`}
            title="コメント管理を開く"
            aria-label={
              `「${post.title}」のコメント管理を開く（${post.commentCount}件`
              + (post.unrepliedCommentCount > 0 ? `、未返信${post.unrepliedCommentCount}件）` : '）')
            }
            className={
              'relative z-10 ml-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-gray-400 '
              + 'hover:bg-gray-700/60 hover:text-emerald-300'
            }
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden />
            <span className="tabular-nums">{post.commentCount}</span>
            {post.unrepliedCommentCount > 0 && (
              <span className="rounded-full bg-sky-500/20 px-1.5 text-sky-300 tabular-nums">
                未返信 {post.unrepliedCommentCount}
              </span>
            )}
          </Link>
        )}
      </div>
    </li>
  );
}


type PostListProperties = {
  posts: PostListItem[];
  /** 管理者向けの操作（タグ管理・コメント管理）を表示するかどうか */
  isAdmin: boolean;
  /** URL から読み取った表示条件 */
  initialFilters: PostListFilters;
  /** 相対時刻（「3時間前」など）の基準日時 */
  now: Date;
};


/**
 * 投稿管理ページの一覧。キーワード・公開状態・著者・タグで絞り込み、並べ替えられる。
 *
 * @param properties - プロパティ
 * @returns 投稿の一覧
 */
export default function PostList({ posts, isAdmin, initialFilters, now }: PostListProperties): JSX.Element {
  const [filters, setFilters] = useState(initialFilters);

  const authors = useMemo(() => {
    const map = new Map<number, string>();
    for (const post of posts) {
      map.set(post.author.id, post.author.name);
    }
    return [...map]
      .map(([id, name]) => ({ value: String(id), label: name }))
      .toSorted((a, b) => a.label.localeCompare(b.label, 'ja'));
  }, [posts]);

  const tags = useMemo(() => {
    const map = new Map<string, { name: string; slug: string; count: number }>();
    const allTags = posts.flatMap((post) => post.tags);
    for (const tag of allTags) {
      const entry = map.get(tag.slug) ?? { ...tag, count: 0 };
      entry.count++;
      map.set(tag.slug, entry);
    }
    return [...map.values()].toSorted((a, b) => a.name.localeCompare(b.name, 'ja'));
  }, [posts]);

  const visiblePosts = useMemo(() => filterAndSortPosts(posts, filters), [posts, filters]);
  const statusCounts = useMemo(() => countByStatus(posts, filters), [posts, filters]);
  const isFiltered = hasActiveFilters(filters);
  // URL で指定されたタグが存在しない場合も選択肢に表示する
  const isUnknownTag = filters.tag !== '' && tags.every((tag) => tag.slug !== filters.tag);

  /**
   * 表示条件を変更し、URL に反映する（再読み込みしても条件が保たれるようにする）。
   *
   * @param changes - 変更する条件
   */
  function updateFilters(changes: Partial<PostListFilters>): void {
    const next = { ...filters, ...changes };
    setFilters(next);
    const query = toSearchParameters(next).toString();
    globalThis.history.replaceState(null, '', query ? `?${query}` : globalThis.location.pathname);
  }

  /**
   * 絞り込み条件を解除する（並び順は保つ）。
   */
  function clearFilters(): void {
    updateFilters({ ...DEFAULT_FILTERS, sort: filters.sort });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* ヘッダー */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl">投稿管理</h1>
          <p className="mt-1 text-sm text-gray-400">
            全{posts.length}件の投稿
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <Link href={TAG_MANAGEMENT_PATH} className={SECONDARY_BUTTON_CLASS_NAME}>
              <Tags className="h-4 w-4" aria-hidden />
              タグ管理
            </Link>
          )}
          <Link href={IMAGE_MANAGEMENT_PATH} className={SECONDARY_BUTTON_CLASS_NAME}>
            <Images className="h-4 w-4" aria-hidden />
            画像管理
          </Link>
          {isAdmin && (
            <Link href={TWITTER_PATH} className={SECONDARY_BUTTON_CLASS_NAME}>
              <Share2 className="h-4 w-4" aria-hidden />
              Twitter連携
            </Link>
          )}
          <Link
            href={NEW_POST_PATH}
            className={PRIMARY_BUTTON_CLASS_NAME}
          >
            <Plus className="h-4 w-4" aria-hidden />
            新規投稿
          </Link>
        </div>
      </div>

      {posts.length === 0 ? (
        // 投稿が1件もない場合
        <EmptyState icon={FilePlus2} title="まだ投稿がありません" description="最初の記事を書いてみましょう。">
          <Link
            href={NEW_POST_PATH}
            className={`${PRIMARY_BUTTON_CLASS_NAME} text-sm`}
          >
            <Plus className="h-4 w-4" aria-hidden />
            新規投稿
          </Link>
        </EmptyState>
      ) : (
        <>
          {/* 公開状態による絞り込み */}
          <FilterChips
            label="公開状態で絞り込む"
            options={STATUS_FILTERS}
            value={filters.status}
            counts={statusCounts}
            isScrollable
            onChange={(status) => updateFilters({ status })}
          />

          {/* キーワード・著者・タグ・並び順 */}
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_10rem_10rem_11rem]">
            <SearchInput
              value={filters.query}
              placeholder="タイトル・説明・タグなどで検索"
              hasShortcut
              onChange={(query) => updateFilters({ query })}
            />
            <div className="grid grid-cols-2 gap-3 md:contents">
              <FilterSelect
                label="著者で絞り込む"
                options={[{ value: '', label: 'すべての著者' }, ...authors]}
                value={filters.author}
                onChange={(author) => updateFilters({ author })}
              />
              <FilterSelect
                label="タグで絞り込む"
                options={[
                  { value: '', label: 'すべてのタグ' },
                  ...(isUnknownTag ? [{ value: filters.tag, label: `#${filters.tag}` }] : []),
                  ...tags.map((tag) => ({ value: tag.slug, label: `#${tag.name}（${tag.count}）` })),
                ]}
                value={filters.tag}
                onChange={(tag) => updateFilters({ tag })}
              />
              <FilterSelect
                label="並び順"
                options={SORT_ORDERS}
                value={filters.sort}
                className="col-span-2 md:col-span-1"
                onChange={(sort) => updateFilters({ sort })}
              />
            </div>
          </div>

          {/* 件数 */}
          <ResultCount
            total={posts.length}
            visible={visiblePosts.length}
            isFiltered={isFiltered}
            onClear={clearFilters}
          />

          {visiblePosts.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {visiblePosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  isAdmin={isAdmin}
                  now={now}
                  onTagSelect={(slug) => updateFilters({ tag: slug })}
                />
              ))}
            </ul>
          ) : (
            // 条件に一致する投稿がない場合
            <NoResults itemName="投稿" onClear={clearFilters} />
          )}
        </>
      )}
    </div>
  );
}
