// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import {
  countByContactStatus, DEFAULT_CONTACT_FILTERS, filterAndSortContacts, hasActiveFilters, parseContactListFilters,
  toSearchParameters,
} from './contact-list';

import type { ContactListItem } from './contact';
import type { ContactListFilters } from './contact-list';


/**
 * お問い合わせを作る。
 *
 * @param id - 問い合わせID（大きいほど受付日時を新しくする）
 * @param values - 既定値から変える項目
 * @returns お問い合わせ
 */
const createContact = (id: number, values: Partial<ContactListItem> = {}): ContactListItem => ({
  id,
  name: '太郎',
  email: 'taro@example.com',
  subject: '質問',
  content: '本文',
  createdAt: new Date(2026, 0, id),
  completedAt: null,
  assignee: null,
  status: 'new',
  needsReply: true,
  messageCount: 0,
  lastActivityAt: new Date(2026, 0, id),
  ...values,
});


const CONTACTS = [
  createContact(1, { status: 'completed', needsReply: false, assignee: { id: 10, name: '担当' } }),
  createContact(2, { status: 'in-progress', assignee: { id: 20, name: '別の担当' }, lastActivityAt: new Date(2026, 1, 1) }),
  createContact(3, { name: '花子', content: 'Ｗｅｂサイトについて' }),
];


/**
 * 表示条件に一致するお問い合わせのIDを返す。
 *
 * @param filters - 既定値から変える表示条件
 * @param currentUserId - ログイン中のユーザーID
 * @returns 問い合わせID
 */
const findIds = (filters: Partial<ContactListFilters>, currentUserId: number | null = 10): number[] => (
  filterAndSortContacts(CONTACTS, { ...DEFAULT_CONTACT_FILTERS, ...filters }, currentUserId).map(({ id }) => id)
);


describe('表示条件と URL の変換', () => {
  it('URL に変換して読み取ると、元に戻る', () => {
    const filters: ContactListFilters = { query: 'a b', status: 'needs-reply', assignee: 'me', sort: 'activity-desc' };

    expect(parseContactListFilters(Object.fromEntries(toSearchParameters(filters)))).toEqual(filters);
  });

  it('既定値は URL に含めない', () => {
    expect(toSearchParameters({ ...DEFAULT_CONTACT_FILTERS, query: ' ' }).toString()).toBe('');
  });

  it('不正な値は、既定値として扱う', () => {
    expect(parseContactListFilters({ status: 'unknown', assignee: '1 OR 1', sort: ['title', 'received-asc'] }))
      .toEqual(DEFAULT_CONTACT_FILTERS);
  });
});


describe('filterAndSortContacts', () => {
  it.each([
    [{}, [3, 2, 1]],
    [{ sort: 'received-asc' }, [1, 2, 3]],
    [{ sort: 'activity-desc' }, [2, 3, 1]],
    [{ status: 'needs-reply' }, [3, 2]],
    [{ status: 'completed' }, [1]],
    [{ assignee: 'me' }, [1]],
    [{ assignee: 'none' }, [3]],
    [{ assignee: '20' }, [2]],
    [{ query: 'WEB\u{3000}花子' }, [3]],
    [{ query: 'web 太郎' }, []],
  ] satisfies [Partial<ContactListFilters>, number[]][])('%o', (filters, expected) => {
    expect(findIds(filters)).toEqual(expected);
  });

  it('ログイン中のユーザーが分からない場合は、自分の担当を0件にする', () => {
    expect(findIds({ assignee: 'me' }, null)).toEqual([]);
  });
});


describe('countByContactStatus', () => {
  it('対応状況の条件は無視し、ほかの条件は適用して数える', () => {
    expect(countByContactStatus(CONTACTS, { ...DEFAULT_CONTACT_FILTERS, status: 'completed' }, null))
      .toEqual({ 'all': 3, 'needs-reply': 2, 'new': 1, 'in-progress': 1, 'completed': 1 });
    expect(countByContactStatus(CONTACTS, { ...DEFAULT_CONTACT_FILTERS, query: '太郎' }, null))
      .toMatchObject({ all: 2, new: 0 });
  });
});


describe('hasActiveFilters', () => {
  it('並び順だけの変更は、絞り込みとみなさない', () => {
    expect(hasActiveFilters({ ...DEFAULT_CONTACT_FILTERS, sort: 'received-asc', query: ' ' })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_CONTACT_FILTERS, assignee: 'none' })).toBe(true);
  });
});
