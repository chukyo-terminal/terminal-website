// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import {
  CommentFormSchema, COMMENT_MAX_LENGTH, countPublicComments, getCommentAuthorName, needsReply, toPublicComments,
} from './post-feedback';

import type { ManagedComment, ManagedCommentAuthor, ManagedReply } from './post-feedback';


const DATE = new Date('2026-11-17T00:00:00Z');

const VISITOR: ManagedCommentAuthor = {
  type: 'visitor', name: null, email: 'visitor@example.com', visitorId: '0b6c1d2e-3f40-4a5b-8c6d-7e8f90a1b2c3',
};

const STAFF: ManagedCommentAuthor = { type: 'staff', id: 14, name: '会員', isPostAuthor: true };


/**
 * 返信を作る。
 *
 * @param values - 既定値から変える項目
 * @returns 返信
 */
const createReply = (values: Partial<ManagedReply> = {}): ManagedReply => ({
  id: 2, author: STAFF, content: '返信', createdAt: DATE, updatedAt: DATE, isEdited: false, isHidden: false,
  replyTo: null, ...values,
});


/**
 * スレッドの起点のコメントを作る。
 *
 * @param values - 既定値から変える項目
 * @returns コメント
 */
const createComment = (values: Partial<ManagedComment> = {}): ManagedComment => ({
  id: 1, author: VISITOR, content: 'コメント', createdAt: DATE, updatedAt: DATE, isEdited: false, isHidden: false,
  replies: [], ...values,
});


describe('CommentFormSchema', () => {
  it('入力値を整える', () => {
    expect(CommentFormSchema.parse({
      authorName: ' 中京 \n 太郎 ', authorEmail: ' visitor@example.com ', content: '\r\n1行目\r\n2行目\r3行目\n',
    })).toEqual({ authorName: '中京 太郎', authorEmail: 'visitor@example.com', content: '1行目\n2行目\n3行目' });
  });

  it('名前が空白だけの場合は、入力されていないものとして扱う', () => {
    expect(CommentFormSchema.parse({ authorName: ' ', authorEmail: 'a@example.com', content: 'a' }).authorName)
      .toBeNull();
  });

  it('改行コードを統一し、前後の空白を除いてから、本文の長さを数える', () => {
    const content = `${'\r\n'.repeat(10)}${'あ'.repeat(COMMENT_MAX_LENGTH)}`;

    expect(CommentFormSchema.safeParse({ authorName: '', authorEmail: 'a@example.com', content }).success).toBe(true);
  });

  it.each([
    [{ content: ' \n ' }, 'コメントを入力してください。'],
    [{ content: 'あ'.repeat(COMMENT_MAX_LENGTH + 1) }, 'コメントは2000文字以内で入力してください。'],
    [{ content: undefined }, 'コメントを入力してください。'],
    [{ authorName: 'あ'.repeat(51) }, '名前は50文字以内で入力してください。'],
    [{ authorEmail: '' }, 'メールアドレスを入力してください。'],
    [{ authorEmail: 'visitor' }, 'メールアドレスの形式が正しくありません。'],
  ])('正しくない入力を拒否する: %o', (values, message) => {
    const result = CommentFormSchema.safeParse({
      authorName: '', authorEmail: 'a@example.com', content: 'a', ...values,
    });

    expect(result.error?.issues.map((issue) => issue.message)).toEqual([message]);
  });
});


describe('toPublicComments', () => {
  it('メールアドレス・訪問者ID・ユーザーIDを含めない', () => {
    const comments = toPublicComments([createComment({ replies: [createReply()] })]);

    expect(comments).toEqual([{
      id: 1,
      author: { type: 'visitor', name: null },
      content: 'コメント',
      createdAt: DATE,
      isEdited: false,
      replies: [{
        id: 2,
        author: { type: 'staff', name: '会員', isPostAuthor: true },
        content: '返信',
        createdAt: DATE,
        isEdited: false,
        replyTo: null,
      }],
    }]);
  });

  it('非表示のスレッドと返信を除く', () => {
    const comments = toPublicComments([
      createComment({ id: 1, isHidden: true, replies: [createReply({ id: 2 })] }),
      createComment({ id: 3, replies: [createReply({ id: 4, isHidden: true }), createReply({ id: 5 })] }),
    ]);

    expect(comments.map(({ id, replies }) => [id, replies.map((reply) => reply.id)])).toEqual([[3, [5]]]);
    expect(countPublicComments(comments)).toBe(2);
  });

  it('返信先が非表示の場合は、返信先の名前を含めない', () => {
    const [{ replies }] = toPublicComments([createComment({
      replies: [
        createReply({ id: 3, replyTo: { id: 2, authorName: '秘密', isHidden: true } }),
        createReply({ id: 4, replyTo: { id: 3, authorName: '会員', isHidden: false } }),
        createReply({ id: 5, replyTo: 'unavailable' }),
      ],
    })]);

    expect(replies.map(({ replyTo }) => replyTo)).toEqual([
      'unavailable', { id: 3, authorName: '会員' }, 'unavailable',
    ]);
  });
});


describe('needsReply', () => {
  it.each([
    ['返信がない', createComment(), true],
    ['管理者が返信した', createComment({ replies: [createReply()] }), false],
    [
      '管理者の返信の後に、訪問者が返信した',
      createComment({ replies: [createReply(), createReply({ author: VISITOR })] }),
      true,
    ],
    [
      '最後の訪問者の返信を非表示にした',
      createComment({ replies: [createReply(), createReply({ author: VISITOR, isHidden: true })] }),
      false,
    ],
    ['管理者の返信を非表示にした', createComment({ replies: [createReply({ isHidden: true })] }), true],
    ['スレッドを非表示にした', createComment({ isHidden: true }), false],
  ])('%s', (_name, comment, expected) => {
    expect(needsReply(comment)).toBe(expected);
  });
});


describe('getCommentAuthorName', () => {
  it('名前が入力されていなければ「名無しさん」と表示する', () => {
    expect(getCommentAuthorName(VISITOR)).toBe('名無しさん');
    expect(getCommentAuthorName(STAFF)).toBe('会員');
  });
});
