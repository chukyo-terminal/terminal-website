// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>

import Link from 'next/link';

import { arrayContains, inArray, sql } from 'drizzle-orm';
import { Code } from 'lucide-react';

import JsonLd from '@/components/elements/json-ld';
import SectionHeading from '@/components/elements/section-heading';
import { tagsTable, publishedPostsView } from '@/db/schema';
import { db } from '@/lib/drizzle';
import { formatDateTime, getFiscalYear } from '@/utils/date';
import { toBreadcrumbList, SITE_TITLE } from '@/utils/json-ld';
import { getSiteUrl } from '@/utils/site-url';

import type { JSX } from 'react';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';


export const metadata: Metadata = {
  title: `投稿一覧 | ${SITE_TITLE}`,
  description: 'Terminalによる投稿記事の一覧ページ',
};


type SearchParameters = {
  tags?: string | string[];
};


export default async function Posts({
  searchParams,
}: {
  searchParams: Promise<SearchParameters>;
}): Promise<JSX.Element> {
  const { tags } = await searchParams;
  const rawTagValues: string[] = [];

  if (Array.isArray(tags)) {
    rawTagValues.push(...tags);
  } else if (typeof tags === 'string') {
    rawTagValues.push(tags);
  }

  const selectedTagSlugs = [...new Set(
    rawTagValues
      .flatMap((value) => value.split(','))
      .map((value) => value.trim())
      .filter((value) => value.length > 0),
  )];

  const selectedTags = await db
    .select({ slug: tagsTable.slug, name: tagsTable.name })
    .from(tagsTable)
    .where(inArray(tagsTable.slug, selectedTagSlugs))
    .then((results) => results.map((result) => ({ slug: result.slug, name: result.name })));

  const posts = await db
    .select({
      id: publishedPostsView.id,
      slug: publishedPostsView.slug,
      title: publishedPostsView.title,
      description: publishedPostsView.description,
      publishedAt: publishedPostsView.publishedAt,
      tags: publishedPostsView.tags,
    })
    .from(publishedPostsView)
    .where(selectedTags.length > 0
      ? arrayContains(
        publishedPostsView.tags,
        sql`${JSON.stringify(selectedTags.map((tag) => ({ slug: tag.slug })))}::JSONB`,
      )
      : undefined);

  const siteUrl = getSiteUrl();

  return (
    <div className="space-y-8 z-50 pt-20">
      {siteUrl && <JsonLd nodes={[toBreadcrumbList(siteUrl, [{ name: '投稿一覧', path: '/posts' }])]} />}
      <SectionHeading icon={Code}>投稿一覧</SectionHeading>

      {selectedTagSlugs.length > 0 && (
        <p className="text-gray-300">
          タグ
          {' '}
          <span className="text-emerald-300">
            {selectedTags.map((tag) => `#${tag.name}`).join(', ')}
          </span>
          {' '}
          のすべてが設定された記事を表示しています。
        </p>
      )}

      {posts.length === 0 ? (
        <p className="text-gray-400">該当する記事はありません。</p>
      ) : (
        <div className="space-y-6">
          {posts.map((post) => {
            const tags = Array.isArray(post.tags) ? post.tags : [];

            return (
              <article
                key={post.id}
                className="rounded-lg border border-gray-800 bg-gray-900/40 p-6 space-y-3"
              >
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
          })}
        </div>
      )}
    </div>
  );
}
