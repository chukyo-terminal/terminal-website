// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { isSamePostFormValues, normalizeSlugInput, PostFormSchema, SLUG_PATTERN } from './post-form';

import type { PostFormValues } from './post-form';


const VALUES: PostFormValues = {
  title: '題名', description: null, slug: 'hello', isPrivate: false, content: '', tags: [{ name: 'Web', slug: 'web' }],
};


describe('SLUG_PATTERN', () => {
  it.each(['a', 'hello-world', '2026', 'a-1-b'])('使える: %s', (slug) => {
    expect(SLUG_PATTERN.test(slug)).toBe(true);
  });

  it.each(['', '-a', 'a-', 'a--b', 'A', 'a_b', 'a/b', 'あ', 'a\n'])('使えない: %j', (slug) => {
    expect(SLUG_PATTERN.test(slug)).toBe(false);
  });
});


describe('PostFormSchema', () => {
  it('正しい値を、変えずに受け付ける', () => {
    expect(PostFormSchema.parse(VALUES)).toEqual(VALUES);
  });

  it.each([
    [{ title: ' \u200B' }, 'タイトルを入力してください。'],
    [{ slug: 'Hello' }, 'スラッグは半角英小文字・数字・ハイフンで入力してください（先頭と末尾のハイフンは不可）。'],
    [{ tags: [{ name: ' ', slug: 'a' }] }, 'タグ名を入力してください。'],
    [{ tags: [{ name: 'あ'.repeat(31), slug: 'a' }] }, 'タグ名は30文字以内で入力してください。'],
    [{ tags: [{ name: 'a', slug: 'あ' }] }, 'タグのスラッグは半角英小文字・数字・ハイフンで入力してください。'],
    [{ tags: [{ name: 'a', slug: 'web' }, { name: 'b', slug: 'web' }] }, '同じタグが重複しています。'],
    [
      { tags: Array.from({ length: 11 }, (_, index) => ({ name: `${index}`, slug: `${index}` })) },
      'タグは10個まで設定できます。',
    ],
  ])('正しくない入力を拒否する: %#', (values, message) => {
    expect(PostFormSchema.safeParse({ ...VALUES, ...values }).error?.issues.map((issue) => issue.message))
      .toEqual([message]);
  });
});


describe('normalizeSlugInput', () => {
  it('大文字を小文字に、空白とアンダースコアをハイフンにする', () => {
    expect(normalizeSlugInput('Hello  World_2026')).toBe('hello-world-2026');
  });
});


describe('isSamePostFormValues', () => {
  it('タグの順番と、説明が空か未設定かの違いは無視する', () => {
    const tags = [{ name: 'Web', slug: 'web' }, { name: 'App', slug: 'app' }];

    expect(isSamePostFormValues({ ...VALUES, tags }, { ...VALUES, tags: tags.toReversed(), description: ' ' }))
      .toBe(true);
  });

  it.each([
    { title: '別の題名' }, { description: '説明' }, { slug: 'other' }, { isPrivate: true }, { content: '本文' },
    { tags: [] }, { tags: [{ name: 'WEB', slug: 'web' }] },
  ])('内容が違えば、変更があるとみなす: %o', (values) => {
    expect(isSamePostFormValues(VALUES, { ...VALUES, ...values })).toBe(false);
  });
});
