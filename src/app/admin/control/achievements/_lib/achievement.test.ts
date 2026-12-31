// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import {
  AchievementFormSchema, countByLink, DEFAULT_ACHIEVEMENT_FILTERS, filterAndSortAchievements, getAchievementFiscalYear,
  listFiscalYears, searchRelatedPosts,
} from './achievement';

import type { Achievement, AchievementListFilters, RelatedPostOption } from './achievement';


/**
 * 実績を作る。
 *
 * @param id - 実績のID
 * @param values - 既定値から変える項目
 * @returns 実績
 */
const createAchievement = (id: number, values: Partial<Achievement>): Achievement => ({
  id,
  title: `実績${id}`,
  description: null,
  postId: null,
  date: '2026-04-01',
  createdAt: new Date(2026, 0, id),
  updatedAt: new Date(2026, 0, id),
  ...values,
});


/**
 * 関連記事の候補を作る。
 *
 * @param id - 投稿ID
 * @param title - タイトル
 * @param publicPath - 公開ページのパス
 * @returns 関連記事の候補
 */
const createPost = (id: number, title: string, publicPath: string | null): RelatedPostOption => ({
  id, title, publicPath, description: null, slug: `post-${id}`, status: 'published', isPrivate: false,
  firstPublishedAt: null,
});


const POSTS = [createPost(10, 'ハッカソン参加記', '/posts/2026/post-10'), createPost(11, '下書きの記事', null)];
const POST_MAP = new Map(POSTS.map((post) => [post.id, post]));
const ACHIEVEMENTS = [
  createAchievement(1, { date: '2026-03-31', description: 'ＨＡＣＫ' }),
  createAchievement(2, { date: '2026-04-01', postId: 10 }),
  createAchievement(3, { date: '2026-04-01', postId: 11 }),
  createAchievement(4, { date: '2026-12-01', postId: 99 }), // 削除された記事
];


/**
 * 表示条件に一致する実績のIDを返す。
 *
 * @param filters - 既定値から変える表示条件
 * @returns 実績のID
 */
const findIds = (filters: Partial<AchievementListFilters>): number[] => (
  filterAndSortAchievements(ACHIEVEMENTS, POST_MAP, { ...DEFAULT_ACHIEVEMENT_FILTERS, ...filters }).map(({ id }) => id)
);


describe('AchievementFormSchema', () => {
  const values = { title: '題名', description: '説明', date: '2026-04-01', postId: null };

  it('空白だけの説明は、設定していないものとして扱う', () => {
    expect(AchievementFormSchema.parse({ ...values, description: ' \n', postId: 1 }).description).toBeNull();
  });

  it.each([
    [{ description: ' ' }, '関連記事を設定しない場合は、説明を入力してください。'],
    [{ title: '' }, 'タイトルを入力してください。'],
    [{ date: '' }, '日付を入力してください。'],
    [{ date: '2026-02-30' }, '日付を入力してください。'],
    [{ postId: 0 }, '関連記事が正しくありません。'],
  ])('正しくない入力を拒否する: %o', (invalid, message) => {
    expect(AchievementFormSchema.safeParse({ ...values, ...invalid }).error?.issues.map((issue) => issue.message))
      .toEqual([message]);
  });
});


describe('年度', () => {
  it('4月1日に年度を切り替える', () => {
    expect(getAchievementFiscalYear('2026-03-31')).toBe(2025);
    expect(getAchievementFiscalYear('2026-04-01')).toBe(2026);
  });

  it('実績のある年度を、重複を除いて新しい順に返す', () => {
    expect(listFiscalYears(ACHIEVEMENTS)).toEqual([2026, 2025]);
  });
});


describe('filterAndSortAchievements', () => {
  it.each([
    [{}, [4, 3, 2, 1]],
    [{ sort: 'date-asc' }, [1, 2, 3, 4]],
    [{ fiscalYear: 2025 }, [1]],
    [{ link: 'linked' }, [4, 3, 2]],
    [{ link: 'unlinked' }, [1]],
    [{ link: 'hidden-post' }, [4, 3]],
    [{ query: 'hack' }, [1]],
    [{ query: 'ﾊｯｶｿﾝ' }, [2]],
  ] satisfies [Partial<AchievementListFilters>, number[]][])('%o', (filters, expected) => {
    expect(findIds(filters)).toEqual(expected);
  });
});


describe('countByLink', () => {
  it('関連記事の条件は無視し、ほかの条件は適用して数える', () => {
    expect(countByLink(ACHIEVEMENTS, POST_MAP, { ...DEFAULT_ACHIEVEMENT_FILTERS, fiscalYear: 2026, link: 'unlinked' }))
      .toEqual({ 'all': 3, 'linked': 3, 'unlinked': 0, 'hidden-post': 2 });
  });
});


describe('searchRelatedPosts', () => {
  it('公開中の記事を先に並べる', () => {
    expect(searchRelatedPosts(POSTS, '').map(({ id }) => id)).toEqual([10, 11]);
  });

  it('タイトルとスラッグから探す', () => {
    expect(searchRelatedPosts(POSTS, '下書き').map(({ id }) => id)).toEqual([11]);
    expect(searchRelatedPosts(POSTS, 'POST-10').map(({ id }) => id)).toEqual([10]);
  });
});
