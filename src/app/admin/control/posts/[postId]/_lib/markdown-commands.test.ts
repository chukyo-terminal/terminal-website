// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { createEditorView, toMarkedText } from './editor-view.fixture';
import {
  insertCodeBlock, insertFootnote, insertHorizontalRule, insertImage, insertLink, insertTable, toggleBlockquote,
  toggleBold, toggleHeading, toggleInlineCode, toggleItalic, toggleList, toggleStrikethrough,
} from './markdown-commands';

import type { MarkdownCommand } from './markdown-commands';


/**
 * コマンドを実行し、実行後の本文と選択範囲を返す。
 *
 * @param command - コマンド
 * @param markedText - 実行前の本文（選択範囲は `«»`、カーソルは `‸` で示す）
 * @returns 実行後の本文
 */
function run(command: MarkdownCommand, markedText: string): string {
  const view = createEditorView(markedText);
  expect(command(view)).toBe(true);
  return toMarkedText(view);
}


describe('インライン装飾', () => {
  it.each([
    ['選択範囲を囲む', 'a«bc»d', 'a**«bc»**d'],
    ['外側の記号を外す', 'a**«bc»**d', 'a«bc»d'],
    ['内側の記号を外す', 'a«**bc**»d', 'a«bc»d'],
    ['選択していなければ、見本を入れて選択する', 'a‸', 'a**«太字»**'],
    ['前後の空白は、記号の外に出す', 'a« bc »d', 'a **«bc»** d'],
    ['複数の選択範囲を、それぞれ囲む', '«a» «b»', '**«a»** **«b»**'],
    ['片側にだけ記号がある場合は囲む', '**«a»', '****«a»**'],
  ])('太字: %s', (_name, before, after) => {
    expect(run(toggleBold, before)).toBe(after);
  });

  it.each([
    ['太字を斜体にもする', toggleItalic, '**«a»**', '***«a»***'],
    ['太字の斜体から、斜体だけを外す', toggleItalic, '***«a»***', '**«a»**'],
    ['太字の斜体から、太字だけを外す', toggleBold, '***«a»***', '*«a»*'],
    ['斜体を太字にもする', toggleBold, '*«a»*', '***«a»***'],
  ])('太字と斜体を区別する: %s', (_name, command, before, after) => {
    expect(run(command, before)).toBe(after);
  });

  it.each([
    ['取り消し線', toggleStrikethrough, '~~«a»~~'],
    ['インラインコード', toggleInlineCode, '`«a»`'],
  ])('%s: 2回実行すると元に戻る', (_name, command, decorated) => {
    expect(run(command, '«a»')).toBe(decorated);
    expect(run(command, decorated)).toBe('«a»');
  });
});


describe('リンクと画像', () => {
  it.each([
    ['URL を選択している場合は、リンク先にする', insertLink, '«https://example.com/a»', '[«リンクテキスト»](https://example.com/a)'],
    ['文章を選択している場合は、表示する文章にする', insertLink, '«a\n  b»', '[a b](«https://»)'],
    ['選択していない場合は、表示する文章を選択する', insertLink, 'a‸', 'a[«リンクテキスト»](https://)'],
    ['画像', insertImage, '«図»', '![図](«https://»)'],
  ])('%s', (_name, command, before, after) => {
    expect(run(command, before)).toBe(after);
  });
});


describe('insertFootnote', () => {
  it.each([
    ['初めての注釈', '本‸文', '本[^1]文\n\n[^1]: «注釈の内容»'],
    ['末尾に改行がある', '本文‸\n', '本文[^1]\n\n[^1]: «注釈の内容»'],
    ['既にある注釈の続き', 'a‸b[^3]\n\n[^3]: 内容', 'a[^4]b[^3]\n\n[^3]: 内容\n[^4]: «注釈の内容»'],
  ])('%s', (_name, before, after) => {
    expect(run(insertFootnote, before)).toBe(after);
  });
});


describe('見出し', () => {
  it.each([
    ['見出しにする', '見‸出し', '## 見‸出し'],
    ['同じレベルなら外す', '## 見‸出し', '見‸出し'],
    ['違うレベルなら変える', '#### 見‸出し', '## 見‸出し'],
    ['レベルが混ざっていれば揃える', '«a\n## b»', '## «a\n## b»'],
    ['行全体を選択した場合に、次の行を含めない', '«a\n»b', '## «a\n»b'],
  ])('%s', (_name, before, after) => {
    expect(run(toggleHeading(2), before)).toBe(after);
  });
});


describe('引用', () => {
  it('空行も含めて1つの引用にし、もう一度実行すると元に戻る', () => {
    expect(run(toggleBlockquote, '«a\n\nb»')).toBe('> «a\n>\n> b»');
    expect(run(toggleBlockquote, '> «a\n>\n> b»')).toBe('«a\n\nb»');
  });

  it('引用でない行が混ざっている場合は、全体を引用にする', () => {
    expect(run(toggleBlockquote, '«> a\nb»').replaceAll(/[«»]/g, '')).toBe('> > a\n> b');
  });
});


describe('リスト', () => {
  it.each([
    ['空行を除いて、箇条書きにする', 'bullet', '«a\n\nb»', '- a\n\n- b'],
    ['空行を除いて番号を付ける', 'ordered', '«a\n\nb»', '1. a\n\n2. b'],
    ['同じ種類なら外す', 'bullet', '«- a\n* b»', 'a\nb'],
    ['違う種類に変える', 'ordered', '«- a\n- b»', '1. a\n2. b'],
    ['字下げを保つ', 'bullet', '«a\n  b»', '- a\n  - b'],
    ['一部だけがリストの場合は、記号を重ねずに揃える', 'bullet', '«- a\nb»', '- a\n- b'],
  ] as const)('%s', (_name, kind, before, after) => {
    expect(run(toggleList(kind), before).replaceAll(/[«»]/g, '')).toBe(after);
  });
});


describe('ブロック要素の挿入', () => {
  it.each([
    ['空の本文', '‸', '```\n‸\n```'],
    ['行の途中', 'a‸b', 'a\n\n```\n‸\n```\n\nb'],
    ['文章に挟まれた空行', 'a\n‸\nb', 'a\n\n```\n‸\n```\n\nb'],
    ['選択した文章を囲む', '«x\ny»', '```\n«x\ny»\n```'],
    ['コードブロックを含む文章は、長い記号で囲む', '«```\nx\n```»', '````\n«```\nx\n```»\n````'],
  ])('コードブロック: %s', (_name, before, after) => {
    expect(run(insertCodeBlock, before)).toBe(after);
  });

  it('表のひな形を入れ、最初の見出しを選択する', () => {
    expect(run(insertTable, '‸')).toBe('| «見出し1» | 見出し2 |\n| --- | --- |\n| セル | セル |');
  });

  it('タブ区切りの文章を、列の数を揃えて表に変換する', () => {
    expect(run(insertTable, '«名前\tA|B\n1\n\n2\t3»'))
      .toBe('| 名前 | A\\|B |\n| --- | --- |\n| 1 |  |\n| 2 | 3 |‸');
  });

  it('区切り線は、選択した文章を消さずに後ろに入れる', () => {
    expect(run(insertHorizontalRule, '«a»b')).toBe('a\n\n---‸\n\nb');
  });
});
