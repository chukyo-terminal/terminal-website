// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import {
  bioMarkdownIt, extractImageSources, faqMarkdownIt, markdownIt, previewMarkdownIt, toBioText,
} from './markdown-it';


describe('注釈', () => {
  const html = markdownIt.render('本文[^a]と本文[^a]\n\n[^a]: 注釈の内容\n\n続き');

  it('同じ注釈を複数回参照しても、同じ番号で表示する', () => {
    expect(html.match(/\[\d[^\]]*\]/g)).toEqual(['[1]', '[1]']);
  });

  it('本文に戻るリンクを、1つだけ出力する', () => {
    expect(html.match(/class="footnote-backref"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="本文に戻る"');
  });

  it('内容を、本文の末尾に出力する', () => {
    expect(html.indexOf('注釈の内容')).toBeGreaterThan(html.indexOf('続き'));
  });

  it('^[内容] の形式は、注釈にしない', () => {
    expect(markdownIt.render('本文^[内容]')).toBe('<p>本文^[内容]</p>\n');
  });
});


describe('会員がレビューなしで公開できる文章の変換', () => {
  it.each([['Q&A', faqMarkdownIt], ['自己紹介', bioMarkdownIt]])('%s では、HTML とスクリプトを使えない', (_name, md) => {
    const html = md.render('<img src=x onerror=alert(1)>\n\n[リンク](javascript:alert(1))');

    expect(html).not.toContain('<img');
    expect(html).not.toContain('<a');
  });

  it.each([['Q&A', faqMarkdownIt], ['自己紹介', bioMarkdownIt]])(
    '%s では、外部のサイトへのリンクだけを新しいタブで開く',
    (_name, md) => {
      expect(md.render('[外部](https://example.com)'))
        .toContain('<a href="https://example.com" target="_blank" rel="noopener noreferrer">');
      expect(md.render('[内部](/posts)')).toContain('<a href="/posts">');
    },
  );
});


describe('extractImageSources', () => {
  it('画像の URL を、入れ子になったものも含めて出現順に返す', () => {
    const tokens = markdownIt.parse(
      '![a](/images/a)\n\n- [![b](/images/b)](https://example.com)\n\n![空]()\n\n`![c](/images/c)`',
      {},
    );

    expect(extractImageSources(tokens)).toEqual(['/images/a', '/images/b']);
  });
});


describe('previewMarkdownIt', () => {
  it('ブロック要素に、ソースの行番号（0始まり）を付ける', () => {
    expect(previewMarkdownIt.render('# 見出し\n\n本文\n\n```\ncode\n```').match(/data-source-line="\d+"/g))
      .toEqual(['data-source-line="0"', 'data-source-line="2"', 'data-source-line="4"']);
  });

  it('行番号のほかは、公開ページと同じ HTML を出力する', () => {
    const source = '# 見出し\n\n- 項目\n\n本文[^1]\n\n[^1]: 注釈';

    expect(previewMarkdownIt.render(source).replaceAll(/ data-source-line="\d+"/g, ''))
      .toBe(markdownIt.render(source));
  });
});


describe('toBioText', () => {
  it('記法を除いて、1行の文章にする', () => {
    expect(toBioText('# はじめに\n\n**太字**と[リンク](https://example.com)\n改行 `code`\n\n- 項目'))
      .toBe('はじめに 太字とリンク 改行 code 項目');
  });

  it('空の場合は、空文字列を返す', () => {
    expect(toBioText('')).toBe('');
  });
});
