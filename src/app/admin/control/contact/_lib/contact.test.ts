// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { getContactStatus, isMailSyncFailing, ReplyFormSchema, toReplySubject } from './contact';


const INQUIRER = { isFromInquirer: true };
const STAFF = { isFromInquirer: false };


describe('getContactStatus', () => {
  it.each([
    ['やり取りがない', [], { status: 'new', needsReply: true }],
    ['問い合わせ者が続けて送った', [INQUIRER], { status: 'new', needsReply: true }],
    ['管理者が返信した', [STAFF], { status: 'in-progress', needsReply: false }],
    ['管理者の返信に、問い合わせ者が返信した', [STAFF, INQUIRER], { status: 'in-progress', needsReply: true }],
  ])('%s', (_name, messages, expected) => {
    expect(getContactStatus(null, messages)).toEqual(expected);
  });

  it('完了にした場合は、最後が問い合わせ者のメッセージでも返信は不要とする', () => {
    expect(getContactStatus(new Date(), [STAFF, INQUIRER])).toEqual({ status: 'completed', needsReply: false });
  });
});


describe('isMailSyncFailing', () => {
  const earlier = new Date('2026-11-17T00:00:00Z');
  const later = new Date('2026-11-17T00:01:00Z');

  it.each([
    ['一度も確認していない', { lastSucceededAt: null, lastFailedAt: null, lastError: null }, false],
    ['最後に成功した', { lastSucceededAt: later, lastFailedAt: earlier, lastError: null }, false],
    ['最後に失敗した', { lastSucceededAt: earlier, lastFailedAt: later, lastError: '失敗' }, true],
    ['一度も成功していない', { lastSucceededAt: null, lastFailedAt: later, lastError: '失敗' }, true],
  ])('%s', (_name, status, expected) => {
    expect(isMailSyncFailing({ ...status, pollInterval: 60_000 })).toBe(expected);
  });
});


describe('toReplySubject', () => {
  it.each([
    ['質問', 'Re: 質問'],
    ['Re: 質問', 'Re: 質問'],
    ['RE:質問', 'RE:質問'],
    ['Review: 質問', 'Re: Review: 質問'],
  ])('%s → %s', (subject, expected) => {
    expect(toReplySubject(subject)).toBe(expected);
  });
});


describe('ReplyFormSchema', () => {
  it('お問い合わせの件名の上限の200文字に「Re: 」を付けても、返信できる', () => {
    const subject = toReplySubject('あ'.repeat(200));

    expect(ReplyFormSchema.safeParse({ subject, content: 'a', markCompleted: true }).success).toBe(true);
    expect(ReplyFormSchema.safeParse({ subject: 'あ'.repeat(256), content: 'a', markCompleted: true }).success)
      .toBe(false);
  });

  it('件名に改行を残さない', () => {
    expect(ReplyFormSchema.parse({ subject: 'a\r\nBcc: b@example.com', content: 'a', markCompleted: false }).subject)
      .toBe('a Bcc: b@example.com');
  });
});
