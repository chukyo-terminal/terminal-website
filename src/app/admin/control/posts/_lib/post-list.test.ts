// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import {
  countByStatus, DEFAULT_FILTERS, filterAndSortPosts, hasActiveFilters, parsePostListFilters, toSearchParameters,
} from './post-list';

import type { PostListFilters, PostListItem } from './post-list';


/**
 * 投稿を作る。
 *
 * @param id - 投稿ID（大きいほど作成日時と更新日時を新しくする）
 * @param values - 既定値から変える項目
 * @returns 投稿
 */
const createPost = (id: number, values: Partial<PostListItem> = {}): PostListItem => ({
  id,
  title: `記事${id}`,
  description: null,
  slug: `post-${id}`,
  isPrivate: false,
  status: 'draft',
  author: { id: 1, name: '太郎' },
  tags: [],
  createdAt: new Date(2026, 0, id),
  updatedAt: new Date(2026, 0, id),
  firstPublishedAt: null,
  scheduledPublishAt: null,
  reviewStatus: null,
  commentCount: 0,
  unrepliedCommentCount: 0,
  publicPath: null,
  ...values,
});


const POSTS = [
  createPost(1, {
    title: 'い', status: 'published', firstPublishedAt: new Date(2026, 5, 1), tags: [{ name: 'Ｗｅｂ', slug: 'web' }],
  }),
  createPost(2, { title: 'あ', author: { id: 2, name: '花子' }, updatedAt: new Date(2026, 1, 1) }),
  createPost(3, { title: 'う', status: 'published-with-draft', firstPublishedAt: new Date(2026, 6, 1) }),
  createPost(4, { title: 'え', status: 'published', isPrivate: true, firstPublishedAt: new Date(2026, 4, 1) }),
];


/**
 * 表示条件に一致する投稿のIDを返す。
 *
 * @param filters - 既定値から変える表示条件
 * @returns 投稿ID
 */
const findIds = (filters: Partial<PostListFilters>): number[] => (
  filterAndSortPosts(POSTS, { ...DEFAULT_FILTERS, ...filters }).map(({ id }) => id)
);


describe('表示条件と URL の変換', () => {
  it('URL に変換して読み取ると、元に戻る', () => {
    const filters: PostListFilters = { query: 'a&b', status: 'has-draft', author: '2', tag: 'web', sort: 'title' };

    expect(parsePostListFilters(Object.fromEntries(toSearchParameters(filters)))).toEqual(filters);
  });

  it('既定値は URL に含めない', () => {
    expect(toSearchParameters(DEFAULT_FILTERS).toString()).toBe('');
  });

  it('不正な値は既定値として扱い、複数ある値は最初のものを使う', () => {
    expect(parsePostListFilters({ status: 'x', author: '-1', sort: 'x', q: ['a', 'b'] }))
      .toEqual({ ...DEFAULT_FILTERS, query: 'a' });
  });
});


describe('filterAndSortPosts', () => {
  it.each([
    [{}, [2, 4, 3, 1]],
    [{ sort: 'updated-asc' }, [1, 3, 4, 2]],
    [{ sort: 'published-desc' }, [3, 1, 4, 2]], // 未公開の記事は末尾
    [{ sort: 'created-desc' }, [4, 3, 2, 1]],
    [{ sort: 'title' }, [2, 1, 3, 4]],
    [{ status: 'published' }, [3, 1]], // 非公開設定の記事は、サイトに表示されない
    [{ status: 'draft' }, [2]],
    [{ status: 'has-draft' }, [3]],
    [{ status: 'private' }, [4]],
    [{ author: '2' }, [2]],
    [{ tag: 'web' }, [1]],
    [{ query: 'WEB 太郎' }, [1]],
    [{ query: 'web 花子' }, []],
  ] satisfies [Partial<PostListFilters>, number[]][])('%o', (filters, expected) => {
    expect(findIds(filters)).toEqual(expected);
  });
});


describe('countByStatus', () => {
  it('公開状態の条件は無視し、ほかの条件は適用して数える', () => {
    expect(countByStatus(POSTS, { ...DEFAULT_FILTERS, status: 'private', author: '1' }))
      .toEqual({ 'all': 3, 'published': 2, 'draft': 0, 'has-draft': 1, 'private': 1 });
  });
});


describe('hasActiveFilters', () => {
  it('並び順だけの変更は、絞り込みとみなさない', () => {
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, sort: 'title' })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, tag: 'web' })).toBe(true);
  });
});
