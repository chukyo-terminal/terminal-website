// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { cache } from 'react';

import { desc, eq } from 'drizzle-orm';

import { publishedPostsView, usersTable } from '@/db/schema';
import { db } from '@/lib/drizzle';

import type { PostCardItem } from '@/components/elements/post-card';
import type { SocialUsernames } from '@/utils/social-account';


/**
 * ユーザーIDの最大値（PostgreSQL の `integer` の最大値）。
 */
const MAX_USER_ID = 2_147_483_647;


/**
 * 公開ページに表示する著者。
 */
export type Author = SocialUsernames & {
  id: number;
  name: string;
  /** 自己紹介（Markdown形式。設定していない場合は `null`） */
  bio: string | null;
  /** 自己紹介の最終更新日時（記録がない場合は `null`） */
  bioUpdatedAt: Date | null;
  /** 公開されている記事（新しい順） */
  posts: PostCardItem[];
};


/**
 * URL の著者IDから、公開ページに表示できる著者を取得する。
 *
 * 記事を公開していないユーザーの情報は公開しないよう、公開されている記事がある場合だけ返す。
 * 同じリクエスト内（メタデータとページの生成）では、結果を再利用する。
 *
 * @param authorIdParameter - URL の著者ID
 * @returns 著者。表示できる著者がいない場合は `null`
 */
export const findAuthor = cache(async (authorIdParameter: string): Promise<Author | null> => {
  const authorId = Number(authorIdParameter);
  if (!/^[1-9]\d*$/.test(authorIdParameter) || authorId > MAX_USER_ID) {
    return null;
  }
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
    .where(eq(publishedPostsView.authorId, authorId))
    .orderBy(desc(publishedPostsView.publishedAt));
  if (posts.length === 0) {
    return null;
  }
  const user = await db
    .select({
      name: usersTable.name,
      displayName: usersTable.displayName,
      bio: usersTable.bio,
      bioUpdatedAt: usersTable.bioUpdatedAt,
      twitterUsername: usersTable.twitterUsername,
      githubUsername: usersTable.githubUsername,
    })
    .from(usersTable)
    .where(eq(usersTable.id, authorId))
    .then((result) => result.at(0));
  if (!user) {
    return null;
  }
  return {
    id: authorId,
    name: user.displayName || user.name,
    bio: user.bio,
    bioUpdatedAt: user.bioUpdatedAt,
    twitterUsername: user.twitterUsername,
    githubUsername: user.githubUsername,
    posts,
  };
});
