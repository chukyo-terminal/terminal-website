// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { EditorSelection, EditorState } from '@codemirror/state';

import type { TransactionSpec } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';


/**
 * 編集コマンドのテストに使うエディタを作る。画面には表示せず、本文と選択範囲だけを扱う。
 *
 * @param markedText - 本文。選択範囲を `«` と `»` で囲み、カーソルの位置に `‸` を書く（複数書ける）
 * @returns エディタ
 */
export function createEditorView(markedText: string): EditorView {
  const ranges = [];
  let text = '';
  let anchor = 0;
  for (const char of markedText) {
    switch (char) {
      case '‸': {
        ranges.push(EditorSelection.cursor(text.length));
        break;
      }
      case '«': {
        anchor = text.length;
        break;
      }
      case '»': {
        ranges.push(EditorSelection.range(anchor, text.length));
        break;
      }
      default: {
        text += char;
      }
    }
  }
  const view = {
    state: EditorState.create({
      doc: text,
      selection: EditorSelection.create(ranges),
      extensions: EditorState.allowMultipleSelections.of(true),
    }),
    dispatch: (...specs: TransactionSpec[]): void => {
      view.state = view.state.update(...specs).state;
    },
    focus: (): void => {},
  };
  return view as unknown as EditorView;
}


/**
 * エディタの本文を、`createEditorView` と同じ書き方で選択範囲を示した文字列にする。
 *
 * @param view - エディタ
 * @returns 選択範囲を示した本文
 */
export function toMarkedText({ state }: EditorView): string {
  let markedText = '';
  let position = 0;
  for (const { from, to, empty } of state.selection.ranges) {
    markedText += state.sliceDoc(position, from);
    markedText += empty ? '‸' : `«${state.sliceDoc(from, to)}»`;
    position = to;
  }
  return markedText + state.sliceDoc(position);
}
