// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import {
  ContactDetailsFormSchema, ContactEmailSchema, parseContactMessageId, splitQuotedText, toContactMessageId,
  toReplyMessageId,
} from './contact';


/**
 * 行をつなげて本文にする。
 *
 * @param lines - 行
 * @returns 本文
 */
const text = (...lines: string[]): string => lines.join('\n');


describe('ContactDetailsFormSchema', () => {
  it('名前と件名に、メールのヘッダーを追加できる改行を残さない', () => {
    const { name, subject } = ContactDetailsFormSchema.parse({
      name: '太郎\r\nBcc: victim@example.com', subject: ' 質問\0\n です ', content: '本文',
    });

    expect(name).toBe('太郎 Bcc: victim@example.com');
    expect(subject).toBe('質問 です');
  });

  it('本文の改行コードを統一し、前後の空白を除く', () => {
    expect(ContactDetailsFormSchema.parse({ name: 'a', subject: 'a', content: '\n1\r\n2\r3 \n' }).content)
      .toBe('1\n2\n3');
  });

  it.each([
    [{ name: '\n' }, 'お名前を入力してください。'],
    [{ name: 'あ'.repeat(101) }, 'お名前は100文字以内で入力してください。'],
    [{ subject: '' }, '件名を入力してください。'],
    [{ subject: 'あ'.repeat(201) }, '件名は200文字以内で入力してください。'],
    [{ content: ' ' }, '本文を入力してください。'],
    [{ content: 'あ'.repeat(10_001) }, '本文は10000文字以内で入力してください。'],
  ])('正しくない入力を拒否する: %o', (values, message) => {
    const result = ContactDetailsFormSchema.safeParse({ name: 'a', subject: 'a', content: 'a', ...values });

    expect(result.error?.issues.map((issue) => issue.message)).toEqual([message]);
  });
});


describe('ContactEmailSchema', () => {
  it('前後の空白を除く', () => {
    expect(ContactEmailSchema.parse(' taro@example.com\n')).toBe('taro@example.com');
  });

  it.each(['', 'taro', 'taro@example', 'a@example.com,b@example.com', 'a@example.com\nBcc: b@example.com'])(
    '1つのメールアドレスでなければ拒否する: %j',
    (value) => {
      expect(ContactEmailSchema.safeParse(value).success).toBe(false);
    },
  );
});


describe('parseContactMessageId', () => {
  it('このサイトが生成した Message-ID から、問い合わせIDを読み取る', () => {
    expect(parseContactMessageId(toContactMessageId(12, 'example.com'), 'example.com')).toBe(12);
    expect(parseContactMessageId(toReplyMessageId(12, 3, 'example.com'), 'example.com')).toBe(12);
    expect(parseContactMessageId(' <CONTACT-12@EXAMPLE.COM> ', 'example.com')).toBe(12);
  });

  it.each([
    '<contact-12@other.example>',
    '<contact-12@example.com.other.example>',
    'contact-12@example.com',
    '<contact-0@example.com>',
    '<contact-99999999999999999999@example.com>',
    '<contact-12.reply-@example.com>',
    '<xcontact-12@example.com>',
    '',
  ])('それ以外の Message-ID は null にする: %j', (messageId) => {
    expect(parseContactMessageId(messageId, 'example.com')).toBeNull();
  });
});


describe('splitQuotedText', () => {
  it('引用がなければ、全体を本文とする', () => {
    expect(splitQuotedText('返信です。\r\n\r\nよろしくお願いします。\n')).toEqual({
      body: '返信です。\n\nよろしくお願いします。', quoted: '',
    });
  });

  it('返信の下の引用を、前置きも含めて分ける', () => {
    expect(splitQuotedText(text(
      '返信です。',
      '',
      '2026年11月19日(木) 17:44 Terminal <contact@example.com>:',
      '',
      '> 元の本文',
      '>',
      '> 続き',
      '',
    ))).toEqual({
      body: '返信です。',
      quoted: text('2026年11月19日(木) 17:44 Terminal <contact@example.com>:', '', '> 元の本文', '>', '> 続き'),
    });
  });

  it('2行に折り返された前置きも、引用に含める', () => {
    expect(splitQuotedText(text(
      'Thank you.', '', 'On Thu, Nov 19, 2026 at 5:44 PM Terminal <', 'contact@example.com> wrote:', '> Hello',
    )).body).toBe('Thank you.');
  });

  it('引用の直前にある「:」で終わる文は、前置きでなければ本文に残す', () => {
    expect(splitQuotedText(text('次の点について:', '> 元の本文')).body).toBe('次の点について:');
  });

  it('引用の下に返信する形式では、先頭の引用を分ける', () => {
    expect(splitQuotedText(text('On Nov 19, Terminal wrote:', '> 元の本文', '', '返信です。'))).toEqual({
      body: '返信です。', quoted: text('On Nov 19, Terminal wrote:', '> 元の本文'),
    });
  });

  it('途中に引用を挟んだ返信は、末尾の引用だけを分ける', () => {
    expect(splitQuotedText(text('> 質問1', '回答1', '> 質問2', '回答2', '', '> 署名'))).toEqual({
      body: text('> 質問1', '回答1', '> 質問2', '回答2'), quoted: '> 署名',
    });
  });

  it.each(['-----Original Message-----', '----- 元のメッセージ -----', '________________________________'])(
    '区切りの行から後ろを引用とする: %s',
    (separator) => {
      expect(splitQuotedText(text('返信です。', '', separator, 'From: Terminal', '元の本文'))).toEqual({
        body: '返信です。', quoted: text(separator, 'From: Terminal', '元の本文'),
      });
    },
  );

  it('すべて引用の場合は、本文が空にならないよう、分けない', () => {
    expect(splitQuotedText('> 元の本文\n> 続き')).toEqual({ body: '> 元の本文\n> 続き', quoted: '' });
  });
});
