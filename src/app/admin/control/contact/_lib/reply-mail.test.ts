// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { splitQuotedText } from '@/utils/contact';

import { buildReplyMailText, buildReplyTemplate, getQuotedMessage } from './reply-mail';

import type { ContactMessage } from './contact';


const CREATED_AT = new Date('2026-11-17T05:05:00Z');


/**
 * やり取りのメッセージを作る。
 *
 * @param isFromInquirer - 問い合わせ者からの返信かどうか
 * @param content - 本文
 * @returns メッセージ
 */
const createMessage = (isFromInquirer: boolean, content = '本文'): ContactMessage => ({
  id: 1, isFromInquirer, author: null, receivedMail: null, subject: 'Re: 質問', content, createdAt: CREATED_AT,
});


describe('getQuotedMessage', () => {
  const contact = { subject: '質問', content: '最初の本文', createdAt: CREATED_AT };

  it('問い合わせ者からの返信がなければ、問い合わせ自体を引用する', () => {
    expect(getQuotedMessage({ ...contact, messages: [createMessage(false)] }))
      .toMatchObject({ kind: 'inquiry', subject: '質問', content: '最初の本文' });
  });

  it('返信があれば、最新の返信から引用を除いて引用する', () => {
    const messages = [
      createMessage(true, '1回目'), createMessage(true, '2回目\n\n> 前のメール'), createMessage(false, '管理者の返信'),
    ];

    expect(getQuotedMessage({ ...contact, messages })).toMatchObject({ kind: 'reply', content: '2回目' });
  });
});


describe('buildReplyMailText', () => {
  it('本文に、署名と引用を付ける', () => {
    expect(buildReplyMailText({
      content: '回答です。',
      inquirerName: '太郎',
      quoted: { kind: 'inquiry', subject: '質問', content: '1行目\n\n2行目', createdAt: CREATED_AT },
      siteUrl: 'https://example.com/',
    })).toBe([
      '回答です。',
      '',
      '-- ',
      '中京大学プログラミングサークルTerminal (CuT)',
      'https://example.com/',
      '',
      '2026/11/17 14:05 に 太郎 様からいただいたお問い合わせ:',
      '> 件名: 質問',
      '>',
      '> 1行目',
      '>',
      '> 2行目',
    ].join('\n'));
  });

  it('このメールの引用の部分を、受信したときに見分けられる', () => {
    const quoted = { kind: 'inquiry', subject: '質問', content: '本文', createdAt: CREATED_AT } as const;
    const text = buildReplyMailText({ content: '回答です。', inquirerName: '太郎', quoted, siteUrl: null });

    expect(splitQuotedText(text).quoted).toContain('> 本文');
    expect(splitQuotedText(text).body).not.toContain('> 本文');
  });
});


describe('buildReplyTemplate', () => {
  it.each([
    ['初めての返信', [], ['お問い合わせいただき、ありがとうございます。', 'の中京と申します。']],
    [
      '問い合わせ者から返信が届いた後',
      [createMessage(false), createMessage(true)],
      ['ご返信いただき、ありがとうございます。', 'の中京です。'],
    ],
  ])('%s', (_name, messages, expected) => {
    const template = buildReplyTemplate({ inquirerName: '太郎', staffName: '中京 花子', messages });

    expect(template.startsWith('太郎 様\n')).toBe(true);
    for (const text of expected) {
      expect(template).toContain(text);
    }
  });

  it('続けて返信する場合は、お礼を入れない', () => {
    expect(buildReplyTemplate({ inquirerName: '太郎', staffName: null, messages: [createMessage(false)] }))
      .toBe('太郎 様\n\n中京大学プログラミングサークルTerminal (CuT)です。\n\n');
  });
});
