// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { countByUsage, DEFAULT_TAG_FILTERS, filterAndSortTags, findTagConflict, TagFormSchema } from './tag';

import type { ManagedTag, TagListFilters } from './tag';


/**
 * タグを作る。
 *
 * @param id - タグのID（大きいほど作成日時を新しく、更新日時を古くする）
 * @param name - タグ名
 * @param slug - スラッグ
 * @param postCount - 記事の数
 * @returns タグ
 */
const createTag = (id: number, name: string, slug: string, postCount: number): ManagedTag => ({
  id, name, slug, postCount, createdAt: new Date(2026, 0, id), updatedAt: new Date(2026, 1, 10 - id),
});


const TAGS = [createTag(1, 'Web', 'web', 1), createTag(2, 'イベント', 'event', 5), createTag(3, 'アプリ', 'app', 0)];


describe('TagFormSchema', () => {
  it('タグ名の先頭の # と、見えない文字を除く', () => {
    expect(TagFormSchema.parse({ name: ' ＃#\u200BNext.js ', slug: ' next-js ' }))
      .toEqual({ name: 'Next.js', slug: 'next-js' });
  });

  it.each([
    [{ name: '#' }, 'タグ名を入力してください。'],
    [{ name: 'あ'.repeat(31) }, 'タグ名は30文字以内で入力してください。'],
    [{ slug: '-web' }, 'スラッグは半角英小文字・数字・ハイフンで入力してください（先頭と末尾のハイフンは不可）。'],
  ])('正しくない入力を拒否する: %o', (values, message) => {
    expect(TagFormSchema.safeParse({ name: 'a', slug: 'a', ...values }).error?.issues.map((issue) => issue.message))
      .toEqual([message]);
  });
});


describe('findTagConflict', () => {
  it('名前は、全角・半角や大文字・小文字の違いを無視して比べる', () => {
    expect(findTagConflict(TAGS, { name: 'ＷＥＢ', slug: 'new' })).toBe('「Web」というタグは既に存在します。');
    expect(findTagConflict(TAGS, { name: '新しい', slug: 'web' })).toBe('スラッグ「web」はタグ「Web」で使われています。');
    expect(findTagConflict(TAGS, { name: '新しい', slug: 'new' })).toBeNull();
  });

  it('編集中のタグ自身とは比べない', () => {
    expect(findTagConflict(TAGS, { name: 'WEB', slug: 'web' }, 1)).toBeNull();
    expect(findTagConflict(TAGS, { name: 'WEB', slug: 'web' }, 2)).not.toBeNull();
  });
});


describe('filterAndSortTags', () => {
  it.each([
    [{ sort: 'posts-desc' }, [2, 1, 3]],
    [{ sort: 'created-desc' }, [3, 2, 1]],
    [{ sort: 'updated-desc' }, [1, 2, 3]],
    [{ usage: 'unused' }, [3]],
    [{ query: '#ＷＥＢ' }, [1]],
    [{ query: 'event' }, [2]],
  ] satisfies [Partial<TagListFilters>, number[]][])('%o', (filters, expected) => {
    expect(filterAndSortTags(TAGS, { ...DEFAULT_TAG_FILTERS, ...filters }).map(({ id }) => id)).toEqual(expected);
  });
});


describe('countByUsage', () => {
  it('キーワードに一致するタグを、使用状況ごとに数える', () => {
    expect(countByUsage(TAGS, '')).toEqual({ all: 3, used: 2, unused: 1 });
    expect(countByUsage(TAGS, 'ア')).toEqual({ all: 1, used: 0, unused: 1 });
  });
});
