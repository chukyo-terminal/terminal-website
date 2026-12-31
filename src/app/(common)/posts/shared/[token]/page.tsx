// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { cache } from 'react';

import { notFound, redirect } from 'next/navigation';

import FootnotePopup from '@/components/elements/footnote-popup';
import { markdownIt } from '@/lib/markdown-it';
import { formatDateTime } from '@/utils/date';
import { findSharedPost } from '@/utils/post-share-queries';
import { SITE_TITLE } from '@/utils/json-ld';
import '@/styles/markdown.css';
import '../../[year]/[slug]/styles.css';

import type { JSX } from 'react';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';


type PageProperties = {
  params: Promise<{ token: string }>;
};


/**
 * 共有リンクの参照先の記事を取得する。メタデータとページの生成で結果を再利用する。
 */
const getSharedPost = cache(findSharedPost);


export async function generateMetadata({ params }: PageProperties): Promise<Metadata> {
  const { token } = await params;
  const post = await getSharedPost(token);
  return {
    title: `${post?.type === 'draft' ? post.draft.title : '投稿'} | ${SITE_TITLE}`,
    description: post?.type === 'draft' ? post.draft.description : null,
    robots: { index: false, follow: false },
    // 記事内のリンクなどから、トークンを含む URL が外部に送信されないようにする
    referrer: 'no-referrer',
  };
}


/**
 * 限定共有された未公開の記事を表示する。共有した版が公開された後は、公開ページに転送する。
 *
 * @param properties - プロパティ
 * @returns 限定共有のページ
 */
export default async function SharedPostPage({ params }: PageProperties): Promise<JSX.Element> {
  const { token } = await params;
  const post = await getSharedPost(token);
  if (!post) {
    notFound();
  }
  if (post.type === 'published') {
    redirect(post.path);
  }
  const { draft } = post;

  return (
    <article className="space-y-8 z-50 pt-20">
      <span className="inline-flex rounded-full border border-amber-500/60 px-2.5 py-0.5 text-xs text-amber-300">
        未公開・限定共有
      </span>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <h1 className="text-4xl font-bold text-emerald-400">{draft.title}</h1>
        <div className="text-sm text-gray-400 shrink-0 sm:ml-4">
          <p className="mt-0! mb-1!">著者: {draft.authorName}</p>
          <p className="my-0!">
            最終更新日: <time dateTime={draft.updatedAt.toISOString()}>{formatDateTime(draft.updatedAt)}</time>
          </p>
        </div>
      </div>
      {draft.tags.length > 0 && (
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {draft.tags.map((tag) => <span key={tag.slug} className="text-emerald-300">#{tag.name}</span>)}
        </div>
      )}
      <div className="h-1 w-20 bg-emerald-400 rounded"></div>
      <div className="text-gray-200">
        <FootnotePopup>
          <div className="markdown-body" dangerouslySetInnerHTML={{ __html: markdownIt.render(draft.content) }} />
        </FootnotePopup>
      </div>
    </article>
  );
}
