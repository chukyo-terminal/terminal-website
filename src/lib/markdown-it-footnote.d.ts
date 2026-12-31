// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

/**
 * `markdown-it-footnote` の型宣言。
 *
 * `@types/markdown-it-footnote` は、markdown-it 本体に同梱されている型と互換性がないため使用しない。
 */
declare module 'markdown-it-footnote' {
  import type { MarkdownIt } from 'markdown-it';

  export default function footnotePlugin(md: MarkdownIt): void;
}
