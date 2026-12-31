// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { FaqFormSchema, FaqOrderSchema, hasSameIds, moveItem, toAnswerExcerpt } from './faq';


describe('FaqFormSchema', () => {
  it('前後の空白を除く', () => {
    expect(FaqFormSchema.parse({ categoryId: 1, question: ' 質問 ', answer: '\n回答\n', isPrivate: false }))
      .toEqual({ categoryId: 1, question: '質問', answer: '回答', isPrivate: false });
  });

  it.each([
    [{ categoryId: 0 }, '分類を選択してください。'],
    [{ question: ' ' }, '質問を入力してください。'],
    [{ question: 'あ'.repeat(201) }, '質問は200文字以内で入力してください。'],
    [{ answer: '' }, '回答を入力してください。'],
    [{ answer: 'あ'.repeat(5001) }, '回答は5000文字以内で入力してください。'],
  ])('正しくない入力を拒否する', (values, message) => {
    const result = FaqFormSchema.safeParse({ categoryId: 1, question: 'a', answer: 'a', isPrivate: false, ...values });

    expect(result.error?.issues.map((issue) => issue.message)).toEqual([message]);
  });
});


describe('並べ替え', () => {
  it('重複したIDを拒否する', () => {
    expect(FaqOrderSchema.safeParse([1, 2]).success).toBe(true);
    expect(FaqOrderSchema.safeParse([1, 1]).success).toBe(false);
  });

  it('現在のIDと過不足がない場合だけ、同じとみなす', () => {
    expect(hasSameIds([1, 2, 3], [3, 1, 2])).toBe(true);
    expect(hasSameIds([1, 2, 3], [1, 2])).toBe(false);
    expect(hasSameIds([1, 2], [1, 2, 3])).toBe(false);
    expect(hasSameIds([1, 2], [1, 3])).toBe(false);
  });

  it('元の配列を変えずに、隣の要素と入れ替える', () => {
    const items = ['a', 'b', 'c'];

    expect(moveItem(items, 1, -1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(items, 1, 1)).toEqual(['a', 'c', 'b']);
    expect(items).toEqual(['a', 'b', 'c']);
  });

  it.each([[0, -1], [2, 1], [3, -1], [-1, 1]] as const)('移動できない場合は null を返す: %d, %d', (index, offset) => {
    expect(moveItem(['a', 'b', 'c'], index, offset)).toBeNull();
  });
});


describe('toAnswerExcerpt', () => {
  it('Markdown の記法を除いて、1行にする', () => {
    expect(toAnswerExcerpt('## 見出し\n\n**太字**と[リンク](https://example.com)、`code`\n- 項目\n1. 番号\n> 引用\n![図](/a.png)'))
      .toBe('見出し 太字とリンク、code 項目 番号 引用 図');
  });
});
