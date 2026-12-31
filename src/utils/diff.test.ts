// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { collapseUnchangedLines, countLineChanges, diffInline, diffLines, diffSequences } from './diff';

import type { DiffLine } from './diff';


/**
 * 差分から、変更前と変更後のテキストを復元する。
 *
 * @param lines - 差分の行
 * @returns 変更前と変更後のテキスト
 */
const restore = (lines: readonly DiffLine[]): { old: string; new: string } => ({
  old: lines.filter(({ type }) => type !== 'insert').map(({ text }) => text).join('\n'),
  new: lines.filter(({ type }) => type !== 'delete').map(({ text }) => text).join('\n'),
});


/**
 * 差分を、行頭に記号を付けた形式にする。
 *
 * @param lines - 差分の行
 * @returns 記号を付けた行（例: `+追加した行`）
 */
const format = (lines: readonly DiffLine[]): string[] => (
  lines.map(({ type, text }) => `${{ equal: ' ', insert: '+', delete: '-' }[type]}${text}`)
);


describe('diffSequences', () => {
  it('最短の編集手順を返す', () => {
    const operations = diffSequences([...'ABCABBA'], [...'CBABAC']);

    expect(operations.filter((operation) => operation !== 'equal')).toHaveLength(5);
    expect(operations.filter((operation) => operation === 'equal')).toHaveLength(4);
  });

  it('片方が空の場合は、すべて追加か削除になる', () => {
    expect(diffSequences([], ['a', 'b'])).toEqual(['insert', 'insert']);
    expect(diffSequences(['a', 'b'], [])).toEqual(['delete', 'delete']);
    expect(diffSequences([], [])).toEqual([]);
  });

  it('編集距離が上限を超える場合は、共通する先頭と末尾を除いて、全体を置き換える', () => {
    expect(diffSequences([...'xabcy'], [...'xdbey'], 1)).toEqual([
      'equal', 'delete', 'delete', 'delete', 'insert', 'insert', 'insert', 'equal',
    ]);
  });
});


describe('diffLines', () => {
  it('削除・追加の順に並べ、変更前と変更後の行番号を付ける', () => {
    const lines = diffLines('a\nb\nc', 'a\nx\ny\nc');

    expect(format(lines)).toEqual([' a', '-b', '+x', '+y', ' c']);
    expect(lines.map(({ oldLineNumber, newLineNumber }) => [oldLineNumber, newLineNumber])).toEqual([
      [1, 1], [2, null], [null, 2], [null, 3], [3, 4],
    ]);
    expect(countLineChanges(lines)).toEqual({ added: 2, removed: 1 });
  });

  it.each([
    ['', ''],
    ['', 'a'],
    ['a\n', 'a'],
    ['a\nb\nc\nd', 'd\nc\nb\na'],
    ['同じ\n違う\n同じ', '同じ\n同じ\n違う\n'],
  ])('差分から、元のテキストを復元できる: %j → %j', (oldText, newText) => {
    expect(restore(diffLines(oldText, newText))).toEqual({ old: oldText, new: newText });
  });

  it('改行コードの違いは、変更とみなさない', () => {
    expect(countLineChanges(diffLines('a\r\nb', 'a\nb'))).toEqual({ added: 0, removed: 0 });
  });

  it('似ている行には、行内の変更箇所を付ける', () => {
    const [deleted, inserted] = diffLines('今日は晴れです', '今日は雨です');

    expect(deleted.segments).toEqual([
      { text: '今日は', isChanged: false }, { text: '晴れ', isChanged: true }, { text: 'です', isChanged: false },
    ]);
    expect(inserted.segments).toEqual([
      { text: '今日は', isChanged: false }, { text: '雨', isChanged: true }, { text: 'です', isChanged: false },
    ]);
  });
});


describe('diffInline', () => {
  it('英単語は、途中で分けずに比べる', () => {
    expect(diffInline('use the npm command', 'use the pnpm command')?.new).toEqual([
      { text: 'use the ', isChanged: false }, { text: 'pnpm', isChanged: true }, { text: ' command', isChanged: false },
    ]);
  });

  it('絵文字を、途中で分けない', () => {
    expect(diffInline('完了です😀', '完了です😁')?.old.at(-1)).toEqual({ text: '😀', isChanged: true });
  });

  it('似ていない行や、長すぎる行は比べない', () => {
    expect(diffInline('まったく違う', 'hello')).toBeNull();
    expect(diffInline('a'.repeat(3001), 'a'.repeat(3001))).toBeNull();
  });
});


describe('collapseUnchangedLines', () => {
  it('変更箇所の前後だけを残し、省略した行の数を示す', () => {
    const oldLines = Array.from({ length: 11 }, (_, index) => `行${index + 1}`);
    const newLines = oldLines.with(5, '変更');

    const items = collapseUnchangedLines(diffLines(oldLines.join('\n'), newLines.join('\n')), 2);

    expect(items.map((item) => (item.kind === 'skip' ? item.count : item.line.text))).toEqual([
      3, '行4', '行5', '行6', '変更', '行7', '行8', 3,
    ]);
  });

  it('変更がなければ、すべて省略する', () => {
    expect(collapseUnchangedLines(diffLines('a\nb', 'a\nb'))).toEqual([{ kind: 'skip', count: 2 }]);
    expect(collapseUnchangedLines([])).toEqual([]);
  });
});
