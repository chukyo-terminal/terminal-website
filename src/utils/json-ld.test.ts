// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import {
  serializeJsonLd, toBlogPosting, toBreadcrumbList, toFaqPage, toOrganization, toProfilePage, toWebsite,
} from './json-ld';

import type { BlogPostingSource } from './json-ld';


const SITE_URL = new URL('https://example.com');


const POST: BlogPostingSource = {
  path: '/posts/2026/hello',
  title: 'こんにちは',
  description: '説明',
  author: { name: '著者', path: '/authors/1' },
  publishedAt: new Date('2026-04-01T00:00:00Z'),
  updatedAt: new Date('2026-05-01T00:00:00Z'),
  tags: ['Web'],
  imageSources: [],
};


describe('toBlogPosting', () => {
  it('記事の情報を、絶対 URL で出力する', () => {
    expect(toBlogPosting(SITE_URL, POST)).toMatchObject({
      '@type': 'BlogPosting',
      'url': 'https://example.com/posts/2026/hello',
      'headline': 'こんにちは',
      'datePublished': '2026-04-01T00:00:00.000Z',
      'dateModified': '2026-05-01T00:00:00.000Z',
      'author': { '@id': 'https://example.com/authors/1#person', 'name': '著者' },
      'keywords': ['Web'],
    });
  });

  it('画像は、HTTP(S) のものだけを、重複を除いて絶対 URL にする', () => {
    const { image } = toBlogPosting(SITE_URL, {
      ...POST,
      imageSources: ['/images/a', 'https://example.com/images/a', 'b.png', 'data:image/png;base64,AAAA', 'http://['],
    });

    expect(image).toEqual(['https://example.com/images/a', 'https://example.com/posts/2026/b.png']);
  });

  it('設定していない項目は出力しない', () => {
    const json = serializeJsonLd([toBlogPosting(SITE_URL, { ...POST, description: '', tags: [] })]);
    const node: unknown = JSON.parse(json);

    expect(node).not.toHaveProperty('description');
    expect(node).not.toHaveProperty('keywords');
    expect(node).not.toHaveProperty('image');
  });
});


describe('ノードどうしの参照', () => {
  it('サイトと記事の運営者は、組織のノードと同じ ID を参照する', () => {
    const { '@id': id } = toOrganization(SITE_URL);

    expect(toWebsite(SITE_URL).publisher).toEqual({ '@id': id });
    expect(toBlogPosting(SITE_URL, POST).publisher).toMatchObject({ '@id': id });
  });

  it('記事の著者は、プロフィールページの人物と同じ ID を参照する', () => {
    const profile = toProfilePage(SITE_URL, { path: '/authors/1', name: '著者', bio: null, profileUrls: [] });

    expect(toBlogPosting(SITE_URL, POST).author)
      .toMatchObject({ '@id': (profile.mainEntity as { '@id': string })['@id'] });
  });
});


describe('toBreadcrumbList', () => {
  it('先頭にトップページを加え、1から番号を付ける', () => {
    expect(toBreadcrumbList(SITE_URL, [{ name: '投稿', path: '/posts' }]).itemListElement).toEqual([
      { '@type': 'ListItem', 'position': 1, 'name': 'ホーム', 'item': 'https://example.com/' },
      { '@type': 'ListItem', 'position': 2, 'name': '投稿', 'item': 'https://example.com/posts' },
    ]);
  });
});


describe('toFaqPage', () => {
  it('質問の URL は、ページ内の質問を指す', () => {
    const { mainEntity } = toFaqPage(SITE_URL, {
      path: '/faq', faqs: [{ fragment: 'faq-1', question: '質問', answerHtml: '<p>回答</p>' }],
    });

    expect(mainEntity).toMatchObject([
      { url: 'https://example.com/faq#faq-1', name: '質問', acceptedAnswer: { text: '<p>回答</p>' } },
    ]);
  });
});


describe('serializeJsonLd', () => {
  it('script 要素を閉じる文字列を埋め込めず、読み込むと元に戻る', () => {
    const json = serializeJsonLd([{ '@type': 'Thing', 'name': '</script><script>alert(1)</script>' }]);

    expect(json).not.toContain('<');
    expect(JSON.parse(json)).toEqual({
      '@context': 'https://schema.org', '@type': 'Thing', 'name': '</script><script>alert(1)</script>',
    });
  });

  it('ノードが複数ある場合は @graph にまとめる', () => {
    expect(JSON.parse(serializeJsonLd([{ '@type': 'A' }, { '@type': 'B' }]))).toEqual({
      '@context': 'https://schema.org', '@graph': [{ '@type': 'A' }, { '@type': 'B' }],
    });
  });
});
