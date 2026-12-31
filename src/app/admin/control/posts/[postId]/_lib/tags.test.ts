// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { cleanTagName, findTagSuggestions, suggestTagSlug, validateNewTag } from './tags';

import type { TagOption } from './post-form';


const OPTIONS: TagOption[] = [
  { name: 'JavaScript', slug: 'javascript', postCount: 5 },
  { name: 'Java', slug: 'java', postCount: 1 },
  { name: 'イベント', slug: 'event', postCount: 9 },
  { name: 'React Native', slug: 'react-native', postCount: 3 },
];


/**
 * 候補のタグ名を返す。
 *
 * @param query - 入力中の文字列
 * @param selected - 選択済みのタグ
 * @returns タグ名
 */
const suggest = (query: string, selected: readonly TagOption[] = []): string[] => (
  findTagSuggestions(OPTIONS, selected, query).map(({ name }) => name)
);


describe('cleanTagName', () => {
  it('前後の空白と、先頭の # だけを除く', () => {
    expect(cleanTagName(' #＃ C# ')).toBe('C#');
  });
});


describe('suggestTagSlug', () => {
  it.each([
    ['Next.js', 'next-js'],
    ['Ｃ＋＋ 入門', 'c'],
    ['イベント2026', '2026'],
    ['イベント', ''],
  ])('%s → %j', (name, expected) => {
    expect(suggestTagSlug(name)).toBe(expected);
  });
});


describe('findTagSuggestions', () => {
  it('前方一致を優先し、その中では記事が多い順に並べる', () => {
    expect(suggest('ja')).toEqual(['JavaScript', 'Java']);
    expect(suggest('#ＥＶ')).toEqual(['イベント']);
    expect(suggest('a')).toEqual(['JavaScript', 'React Native', 'Java']);
  });

  it('入力が空の場合は、よく使われているタグを、選択済みのものを除いて返す', () => {
    expect(suggest('', [OPTIONS[2]])).toEqual(['JavaScript', 'React Native', 'Java']);
  });

  it('8件までにする', () => {
    const options = Array.from({ length: 20 }, (_, index) => ({ name: `t${index}`, slug: `t${index}`, postCount: 0 }));

    expect(findTagSuggestions(options, [], 't')).toHaveLength(8);
  });
});


describe('validateNewTag', () => {
  it.each([
    [{ name: '', slug: 'a' }, 'タグ名を入力してください。'],
    [{ name: 'あ'.repeat(31), slug: 'a' }, 'タグ名は30文字以内で入力してください。'],
    [{ name: '新しい', slug: '' }, 'スラッグは半角英小文字・数字・ハイフンで入力してください（先頭と末尾のハイフンは不可）。'],
    [{ name: 'ｊａｖａ', slug: 'java2' }, '「Java」というタグは既に存在します。'],
    [{ name: '新しい', slug: 'java' }, 'スラッグ「java」はタグ「Java」で使われています。'],
    [{ name: '選択済み', slug: 'other' }, '「選択済み」というタグは既に存在します。'],
    [{ name: '新しい', slug: 'new' }, null],
  ])('%o', (tag, expected) => {
    expect(validateNewTag(tag, OPTIONS, [{ name: '選択済み', slug: 'selected' }])).toBe(expected);
  });
});
