// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { notFound } from 'next/navigation';

import { UserRound } from 'lucide-react';

import JsonLd from '@/components/elements/json-ld';
import NewTabLink from '@/components/elements/new-tab-link';
import PostCard from '@/components/elements/post-card';
import SectionHeading from '@/components/elements/section-heading';
import { bioMarkdownIt, toBioText } from '@/lib/markdown-it';
import { getAuthorPath } from '@/utils/author';
import { formatDate } from '@/utils/date';
import { toBreadcrumbList, toProfilePage, SITE_TITLE } from '@/utils/json-ld';
import { getSiteUrl } from '@/utils/site-url';
import { toSocialLinks } from '@/utils/social-account';
import '@/styles/markdown.css';

import { findAuthor } from './_lib/author';

import type { JSX } from 'react';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';


type PageProperties = {
  params: Promise<{ authorId: string }>;
};


export async function generateMetadata({ params }: PageProperties): Promise<Metadata> {
  const { authorId } = await params;
  const author = await findAuthor(authorId);
  if (!author) {
    return { title: `著者 | ${SITE_TITLE}` };
  }
  return {
    title: `${author.name} | ${SITE_TITLE}`,
    description: (author.bio && toBioText(author.bio)) || `${author.name}のプロフィールと投稿記事の一覧ページ`,
  };
}


/**
 * 記事の著者のプロフィール（名前・肩書・自己紹介・連携したアカウント・公開されている記事）を表示する。
 *
 * @param properties - プロパティ
 * @returns 著者のプロフィールページ
 */
export default async function AuthorPage({ params }: PageProperties): Promise<JSX.Element> {
  const { authorId } = await params;
  const author = await findAuthor(authorId);
  if (!author) {
    notFound();
  }
  const socialLinks = toSocialLinks(author);
  const siteUrl = getSiteUrl();
  const path = getAuthorPath(author.id);

  return (
    <div className="space-y-8 z-50 pt-20">
      {siteUrl && (
        <JsonLd
          nodes={[
            toProfilePage(siteUrl, {
              path,
              name: author.name,
              bio: author.bio && toBioText(author.bio),
              profileUrls: socialLinks.map(({ url }) => url),
            }),
            toBreadcrumbList(siteUrl, [
              { name: '投稿一覧', path: '/posts' },
              { name: author.name, path },
            ]),
          ]}
        />
      )}
      <SectionHeading icon={UserRound} level="h1">{author.name}</SectionHeading>

      {author.titles.length > 0 && (
        <ul aria-label="肩書" className="flex flex-wrap gap-x-6 gap-y-1 text-gray-300">
          {author.titles.map((title) => <li key={title}>{title}</li>)}
        </ul>
      )}

      {author.bio && (
        <div className="max-w-3xl space-y-2">
          <div
            className="markdown-body text-gray-300"
            // HTML を使用できない設定で変換するため、無害化は不要
            dangerouslySetInnerHTML={{ __html: bioMarkdownIt.render(author.bio) }}
          />
          {author.bioUpdatedAt && (
            <p className="text-sm text-gray-500">
              最終更新日: <time dateTime={author.bioUpdatedAt.toISOString()}>{formatDate(author.bioUpdatedAt)}</time>
            </p>
          )}
        </div>
      )}

      {socialLinks.length > 0 && (
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {socialLinks.map(({ service, label, url }) => (
            <li key={service}><NewTabLink href={url}>{label}</NewTabLink></li>
          ))}
        </ul>
      )}

      <section className="space-y-6">
        <h2 className="text-2xl font-bold text-gray-200">投稿記事</h2>
        {author.posts.map((post) => <PostCard key={post.id} post={post} />)}
      </section>
    </div>
  );
}
