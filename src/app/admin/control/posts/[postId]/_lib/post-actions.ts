// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { DrizzleQueryError, and, asc, desc, eq, inArray, isNull, ne, or } from 'drizzle-orm';
import { DatabaseError } from 'pg';
import { PostgresError } from 'pg-error-enum';

import { postContentsTable, postTagsTable, postsTable, tagsTable } from '@/db/schema';
import { getFiscalYear } from '@/utils/date';
import { ReviewRequiredError } from '@/utils/post-publish';

import type { db } from '@/lib/drizzle';
import type { PostTag } from './post-form';


/**
 * トランザクション内でクエリを実行するオブジェクト。
 */
export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];


/**
 * 保存・公開処理を中断し、利用者にメッセージを表示するためのエラー。
 */
export class PostActionError extends Error {}


/**
 * 一意性制約違反のエラーの場合に、違反した制約の名前を返す。
 *
 * @param e - エラー
 * @returns 違反した制約の名前（一意性制約違反でない場合は `null`）
 */
function getViolatedUniqueConstraint(e: unknown): string | null {
  if (
    e instanceof DrizzleQueryError
    && e.cause instanceof DatabaseError
    && e.cause.code === PostgresError.UNIQUE_VIOLATION
  ) {
    return e.cause.constraint ?? '';
  }
  return null;
}


/**
 * 保存・公開処理で発生したエラーを、利用者に表示するメッセージに変換する。
 *
 * @param e - エラー
 * @param fallback - 想定外のエラーの場合のメッセージ
 * @returns 表示するメッセージ
 */
export function toErrorMessage(e: unknown, fallback: string): string {
  if (e instanceof PostActionError || e instanceof ReviewRequiredError) {
    return e.message;
  }
  switch (getViolatedUniqueConstraint(e)) {
    case null: {
      return fallback;
    }
    case 'posts_year_slug_unique': {
      return '同じ年度に同じスラッグの記事が既に存在します。別のスラッグを指定してください。';
    }
    case 'tags_name_unique':
    case 'tags_slug_unique': {
      return '同じタグが別の操作で同時に登録されました。もう一度保存してください。';
    }
    default: {
      return fallback;
    }
  }
}


/**
 * スラッグがほかの記事で使われている場合に、利用者に表示するメッセージを返す。
 *
 * 記事の URL は公開年度ごとに一意なので、同じ年度に公開した記事だけを重複とみなす。
 * 未公開の記事は、データベースの制約では公開するまで重複を検出できないため、今年度に公開するものとして判定する。
 *
 * @param executor - クエリを実行するオブジェクト
 * @param slug - スラッグ
 * @param post - スラッグを設定する記事（新しく作成する場合は省略する）
 * @returns メッセージ。使われていない場合は `null`
 */
export async function findSlugConflict(
  executor: Pick<Transaction, 'select'>,
  slug: string,
  post?: { id: number; year: number | null },
): Promise<string | null> {
  const currentYear = getFiscalYear(new Date());
  const year = post?.year ?? currentYear;
  const conflict = await executor
    .select({ title: postContentsTable.title })
    .from(postsTable)
    .innerJoin(postContentsTable, eq(postContentsTable.postId, postsTable.id))
    .where(and(
      eq(postsTable.slug, slug),
      year === currentYear ? or(eq(postsTable.year, year), isNull(postsTable.year)) : eq(postsTable.year, year),
      post && ne(postsTable.id, post.id),
    ))
    .orderBy(asc(postsTable.id), desc(postContentsTable.identifier))
    .limit(1)
    .then((rows) => rows.at(0));
  return conflict ? `スラッグ「${slug}」は記事「${conflict.title}」で使われています。` : null;
}


/**
 * 記事に設定されているタグを取得する。
 *
 * @param executor - クエリを実行するオブジェクト
 * @param postId - 投稿ID
 * @returns 名前の順に並べたタグ
 */
export async function selectPostTags(executor: Pick<Transaction, 'select'>, postId: number): Promise<PostTag[]> {
  return await executor
    .select({ name: tagsTable.name, slug: tagsTable.slug })
    .from(postTagsTable)
    .innerJoin(tagsTable, eq(postTagsTable.tagId, tagsTable.id))
    .where(eq(postTagsTable.postId, postId))
    .orderBy(asc(tagsTable.name));
}


/**
 * 記事に設定するタグを更新する。存在しないタグは新しく登録する。
 *
 * @param tx - トランザクション
 * @param postId - 投稿ID
 * @param tags - 設定するタグ
 */
export async function syncPostTags(tx: Transaction, postId: number, tags: readonly PostTag[]): Promise<void> {
  const existingTags = tags.length > 0
    ? await tx
      .select({ id: tagsTable.id, name: tagsTable.name, slug: tagsTable.slug })
      .from(tagsTable)
      .where(or(
        inArray(tagsTable.slug, tags.map((tag) => tag.slug)),
        inArray(tagsTable.name, tags.map((tag) => tag.name)),
      ))
    : [];

  const tagIds: number[] = [];
  const newTags: PostTag[] = [];
  for (const tag of tags) {
    const sameSlug = existingTags.find((existing) => existing.slug === tag.slug);
    const sameName = existingTags.find((existing) => existing.name === tag.name);
    if (sameSlug && sameSlug.name === tag.name) {
      tagIds.push(sameSlug.id);
    } else if (sameSlug) {
      throw new PostActionError(`タグのスラッグ「${tag.slug}」は、既にタグ「${sameSlug.name}」で使われています。`);
    } else if (sameName) {
      throw new PostActionError(`タグ「${tag.name}」は、既に別のスラッグ（${sameName.slug}）で登録されています。`);
    } else {
      newTags.push(tag);
    }
  }

  if (newTags.length > 0) {
    const inserted = await tx
      .insert(tagsTable)
      .values(newTags.map((tag) => ({ name: tag.name, slug: tag.slug })))
      .returning({ id: tagsTable.id });
    tagIds.push(...inserted.map((row) => row.id));
  }

  const currentTagIds = new Set(
    await tx
      .select({ tagId: postTagsTable.tagId })
      .from(postTagsTable)
      .where(eq(postTagsTable.postId, postId))
      .then((rows) => rows.map((row) => row.tagId)),
  );
  const nextTagIds = new Set(tagIds);
  const removedTagIds = [...currentTagIds.difference(nextTagIds)];
  const addedTagIds = [...nextTagIds.difference(currentTagIds)];
  if (removedTagIds.length > 0) {
    await tx
      .delete(postTagsTable)
      .where(and(eq(postTagsTable.postId, postId), inArray(postTagsTable.tagId, removedTagIds)));
  }
  if (addedTagIds.length > 0) {
    await tx
      .insert(postTagsTable)
      .values(addedTagIds.map((tagId) => ({ postId, tagId })));
  }
}
