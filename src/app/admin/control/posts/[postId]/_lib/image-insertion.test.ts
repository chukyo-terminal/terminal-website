// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { createEditorView, toMarkedText } from './editor-view.fixture';
import { createUploadPlaceholder, insertImageLines, replaceUploadPlaceholder } from './image-insertion';


describe('createUploadPlaceholder', () => {
  it('同じ名前のファイルでも、異なる目印にする', () => {
    expect(createUploadPlaceholder('a.png')).not.toBe(createUploadPlaceholder('a.png'));
  });

  it('ファイルの名前に含まれる記号をエスケープする', () => {
    expect(createUploadPlaceholder('a](x).png')).toMatch(/^!\[a\\\]\(x\)\.png をアップロード中…\]\(uploading:[\da-z]+-\d+\)$/);
  });
});


describe('insertImageLines', () => {
  it.each([
    ['空の本文', '‸', '1\n2‸'],
    ['行の途中', 'a‸b', 'a\n1\n2‸\nb'],
    ['空行', 'a\n‸\nb', 'a\n1\n2‸\nb'],
    ['選択範囲を置き換える', 'a«x»b', 'a\n1\n2‸\nb'],
  ])('画像を独立した行に入れる: %s', (_name, before, after) => {
    const view = createEditorView(before);

    insertImageLines(view, ['1', '2']);

    expect(toMarkedText(view)).toBe(after);
  });

  it('位置を指定した場合は、選択範囲を置き換えない', () => {
    const view = createEditorView('«ab»');

    insertImageLines(view, ['1'], 2);

    expect(toMarkedText(view)).toBe('ab\n1‸');
  });
});


describe('replaceUploadPlaceholder', () => {
  it.each([
    ['画像に置き換える', 'a\nPLACEHOLDER\nb', '![](/a)', 'a\n![](/a)\nb'],
    ['削除するときは、行ごと削除する', 'a\nPLACEHOLDER\nb', '', 'a\nb'],
    ['最後の行を削除する', 'a\nPLACEHOLDER', '', 'a'],
    ['1行だけの本文から削除する', 'PLACEHOLDER', '', ''],
    ['文章と同じ行にある場合は、目印だけを削除する', 'aPLACEHOLDERb\nc', '', 'ab\nc'],
  ])('%s', (_name, before, replacement, after) => {
    const view = createEditorView(`‸${before}`);

    expect(replaceUploadPlaceholder(view, 'PLACEHOLDER', replacement)).toBe(true);
    expect(view.state.doc.toString()).toBe(after);
  });

  it('アップロード中に目印が消された場合は、何もしない', () => {
    const view = createEditorView('‸本文');

    expect(replaceUploadPlaceholder(view, 'PLACEHOLDER', '![](/a)')).toBe(false);
    expect(view.state.doc.toString()).toBe('本文');
  });
});
