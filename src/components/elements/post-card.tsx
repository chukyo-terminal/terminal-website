// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>

import Link from 'next/link';

import { formatDateTime, getFiscalYear } from '@/utils/date';

import type { JSX } from 'react';


/**
 * 公開ページの一覧に表示する記事。
 */
export type PostCardItem = {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  /** 初めて公開された日時 */
  publishedAt: Date | null;
  tags: { name: string; slug: string }[] | null;
};


/**
 * 公開ページの一覧に表示する記事のカード。
 *
 * @param properties - プロパティ
 * @returns 記事のカード
 */
export default function PostCard({ post }: { post: PostCardItem }): JSX.Element {
  const tags = Array.isArray(post.tags) ? post.tags : [];

  return (
    <article className="rounded-lg border border-gray-800 bg-gray-900/40 p-6 space-y-3">
      <h3 className="text-2xl font-bold text-emerald-300">
        <Link href={`/posts/${getFiscalYear(post.publishedAt!)}/${post.slug}`} className="hover:underline">
          {post.title}
        </Link>
      </h3>
      {post.description && <p className="text-gray-300 leading-relaxed">{post.description}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-400">
        <span>公開日: {formatDateTime(post.publishedAt!)}</span>
        <div className="flex flex-wrap gap-x-2 gap-y-1">
          {tags.map((tag) => (
            <Link
              key={tag.slug}
              href={`/posts?tags=${tag.slug}`}
              className="text-emerald-300 hover:text-emerald-200 hover:underline"
            >
              #{tag.name}
            </Link>
          ))}
        </div>
      </div>
    </article>
  );
}
