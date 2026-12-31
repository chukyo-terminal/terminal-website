// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { countByCommentStatus, DEFAULT_COMMENT_FILTERS, filterAndSortComments, formatVisitorTag } from './comment-list';

import type { ManagedComment, ManagedCommentAuthor, ManagedReply } from '@/utils/post-feedback';
import type { CommentListFilters } from './comment-list';


const VISITOR: ManagedCommentAuthor = { type: 'visitor', name: '訪問者', email: 'visitor@example.com', visitorId: 'v' };
const STAFF: ManagedCommentAuthor = { type: 'staff', id: 1, name: '会員', isPostAuthor: false };


/**
 * スレッドを作る。
 *
 * @param id - コメントのID（大きいほど新しくする）
 * @param options - 非表示にするかどうかと、返信のうち既定値から変える項目
 * @returns スレッドの起点のコメント
 */
function createThread(
  id: number,
  { isHidden = false, replies = [] }: { isHidden?: boolean; replies?: Partial<ManagedReply>[] } = {},
): ManagedComment {
  const createdAt = new Date(2026, 0, id);
  const base = { id, author: VISITOR, content: '感想', createdAt, updatedAt: createdAt, isEdited: false };
  return {
    ...base,
    isHidden,
    replies: replies.map((reply) => ({ ...base, isHidden: false, replyTo: null, ...reply })),
  };
}


const COMMENTS = [
  createThread(1),
  createThread(2, { replies: [{ author: STAFF, content: 'ありがとうございます' }] }),
  createThread(3, { replies: [{ author: STAFF }, { author: VISITOR }] }),
  createThread(4, { isHidden: true }),
  createThread(5, { replies: [{ author: STAFF }, { author: VISITOR, isHidden: true }] }),
];


describe('filterAndSortComments', () => {
  it.each([
    [{}, [5, 4, 3, 2, 1]],
    [{ sort: 'oldest' }, [1, 2, 3, 4, 5]],
    [{ status: 'unreplied' }, [3, 1]],
    [{ status: 'replied' }, [5, 2]],
    [{ status: 'hidden' }, [5, 4]],
    [{ query: 'ありがとう 感想' }, [2]], // スレッド全体から探す
    [{ query: 'VISITOR@' }, [5, 4, 3, 2, 1]],
  ] satisfies [Partial<CommentListFilters>, number[]][])('%o', (filters, expected) => {
    expect(filterAndSortComments(COMMENTS, { ...DEFAULT_COMMENT_FILTERS, ...filters }).map(({ id }) => id))
      .toEqual(expected);
  });
});


describe('countByCommentStatus', () => {
  it('キーワードに一致するスレッドを、状態ごとに数える', () => {
    expect(countByCommentStatus(COMMENTS, '')).toEqual({ all: 5, unreplied: 2, replied: 2, hidden: 2 });
    expect(countByCommentStatus(COMMENTS, 'ありがとう')).toEqual({ all: 1, unreplied: 0, replied: 1, hidden: 0 });
  });
});


describe('formatVisitorTag', () => {
  it('訪問者IDの先頭の6文字を表示する', () => {
    expect(formatVisitorTag('1a2b3c4d-0000-4000-8000-000000000000')).toBe('#1a2b3c');
  });
});
