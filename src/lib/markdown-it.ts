// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import MarkdownIt from 'markdown-it';
import footnote from 'markdown-it-footnote';

import type { MarkdownItOptions, MarkdownIt as MarkdownItInstance, Token } from 'markdown-it';


/**
 * 記事の Markdown を HTML に変換する際の共通オプション。
 */
const markdownItOptions: MarkdownItOptions = {
  html: true,
  linkify: true,
  typographer: true,
};


/**
 * 注釈（本文中の `[^1]` と、その内容を書く `[^1]: 内容`）を使えるようにするプラグイン。
 *
 * 注釈の内容は、書いた位置にかかわらず本文の末尾にまとめて出力する。
 *
 * @param md - プラグインを適用する markdown-it インスタンス
 */
const footnotePlugin = (md: MarkdownItInstance): void => {
  md.use(footnote);
  // `^[内容]` の形式は使用しない
  md.inline.ruler.disable('footnote_inline');
  // 同じ注釈を複数回参照しても、同じ番号で表示する（既定では2回目以降が `[1:1]` のようになる）
  md.renderer.rules.footnote_caption = (tokens, index) => `[${Number(tokens[index].meta?.id) + 1}]`;

  const defaultRenderAnchor = md.renderer.rules.footnote_anchor!;
  md.renderer.rules.footnote_anchor = (tokens, index, options, environment, self) => {
    // 複数回参照していても、戻るリンクは1つだけ出力する（戻る位置は、番号を押したときに FootnotePopup で切り替える）
    if (Number(tokens[index].meta?.subId) > 0) {
      return '';
    }
    tokens[index].attrSet('aria-label', '本文に戻る');
    return defaultRenderAnchor(tokens, index, options, environment, self);
  };
};


/**
 * 記事の Markdown を HTML に変換するためのインスタンス。
 */
export const markdownIt = new MarkdownIt(markdownItOptions).use(footnotePlugin);


/**
 * Markdown のトークン列から、画像（`![代替テキスト](URL)`）の URL を出現順に取り出す。
 *
 * @param tokens - `parse()` で得たトークン列
 * @returns 画像の URL（`src` 属性の値）
 */
export function extractImageSources(tokens: Token[]): string[] {
  return tokens.flatMap((token) => {
    if (token.type === 'image') {
      const source = token.attrGet('src');
      return typeof source === 'string' && source.length > 0 ? [source] : [];
    }
    return token.children ? extractImageSources(token.children) : [];
  });
}


/**
 * ブロック要素に、対応する Markdown ソースの行番号（0始まり）を `data-source-line` 属性として付与するプラグイン。
 *
 * @param md - プラグインを適用する markdown-it インスタンス
 */
const sourceLinePlugin = (md: MarkdownItInstance): void => {
  md.core.ruler.push('source_line', (state) => {
    for (const token of state.tokens) {
      if (token.block && token.map && token.nesting !== -1) {
        token.attrSet('data-source-line', String(token.map[0]));
      }
    }
  });
};


/**
 * 記事編集画面のプレビュー用インスタンス。
 *
 * 公開ページと同じ設定で変換したうえで、エディタとプレビューのスクロールを同期するためにソースの行番号を出力する。
 */
export const previewMarkdownIt = new MarkdownIt(markdownItOptions).use(footnotePlugin).use(sourceLinePlugin);


/**
 * 外部のサイトへのリンクを、新しいタブで開くようにするプラグイン。
 *
 * @param md - プラグインを適用する markdown-it インスタンス
 */
const externalLinkPlugin = (md: MarkdownItInstance): void => {
  const defaultRender = md.renderer.rules.link_open
    ?? ((tokens, index, options, _environment, self) => self.renderToken(tokens, index, options));
  md.renderer.rules.link_open = (tokens, index, options, environment, self) => {
    const href = tokens[index].attrGet('href');
    if (typeof href === 'string' && /^https?:\/\//i.test(href)) {
      tokens[index].attrSet('target', '_blank');
      tokens[index].attrSet('rel', 'noopener noreferrer');
    }
    return defaultRender(tokens, index, options, environment, self);
  };
};


/**
 * Q&Aの回答の Markdown を HTML に変換するためのインスタンス。
 *
 * 回答は公開ページと管理画面のプレビューの両方で表示するため、HTML は使用できないようにする。
 */
export const faqMarkdownIt = new MarkdownIt({ ...markdownItOptions, html: false }).use(externalLinkPlugin);


/**
 * 著者の自己紹介の Markdown を HTML に変換するためのインスタンス。
 *
 * 会員がレビューを通さずに公開できるため、スクリプトなどを埋め込めないよう、HTML は使用できないようにする
 * （`javascript:` などのリンクは、markdown-it が既定で無効にする）。改行は、そのまま反映する。
 */
export const bioMarkdownIt = new MarkdownIt({ ...markdownItOptions, html: false, breaks: true })
  .use(externalLinkPlugin);


/**
 * Markdown のトークン列から、記法を除いた文章を取り出す。
 *
 * @param tokens - `parse()` で得たトークン列
 * @returns 文章（段落などの区切りは空白にする）
 */
function extractText(tokens: Token[]): string {
  return tokens.map((token) => {
    if (token.type === 'softbreak' || token.type === 'hardbreak') {
      return ' ';
    }
    const text = token.children ? extractText(token.children) : token.content;
    return token.type === 'inline' ? `${text} ` : text;
  }).join('');
}


/**
 * 自己紹介の Markdown を、1行のプレーンテキストに変換する（検索エンジン向けの説明や、一覧での表示に使う）。
 *
 * @param bio - 自己紹介（Markdown形式）
 * @returns 記法を除き、空白をまとめた文章
 */
export function toBioText(bio: string): string {
  return extractText(bioMarkdownIt.parse(bio, {})).replaceAll(/\s+/g, ' ').trim();
}
