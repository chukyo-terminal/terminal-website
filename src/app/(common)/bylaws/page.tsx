// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import Link from 'next/link';
import { readFile } from 'node:fs/promises';
import { Fragment } from 'react';
import { XMLParser } from 'fast-xml-parser';

import JsonLd from '@/components/elements/json-ld';
import { KleeOne } from '@/styles/font';
import { toBreadcrumbList, SITE_TITLE } from '@/utils/json-ld';
import { getSiteUrl } from '@/utils/site-url';

import type { Metadata } from 'next';
import type { JSX } from 'react';

type LawSentence = string | string[];


interface LawParagraph {
  ParagraphNum: string;
  ParagraphSentence: {
    Sentence: LawSentence;
  };
  Item?: {
    ItemTitle: string;
    ItemSentence: {
      Sentence: LawSentence;
    } | {
      Column: {
        Sentence: string;
      }[];
    };
    Subitem1?: {
      Subitem1Title: string;
      Subitem1Sentence: {
        Sentence: LawSentence;
      };
    }[];
  }[];
}

interface LawXml {
  Law: {
    LawNum: string;
    LawBody: {
      LawTitle: string;
      MainProvision: {
        Chapter: {
          ChapterTitle: string;
          Article: {
            ArticleCaption: string;
            ArticleTitle: string;
            Paragraph: LawParagraph | LawParagraph[];
          }[];
        }[];
      };
      SupplProvision: {
        SupplProvisionLabel: string;
        Paragraph: LawParagraph[];
      };
    };
  };
}

export const metadata: Metadata = {
  title: `会則 | ${SITE_TITLE}`,
  description: '中京大学プログラミングサークルTerminal (CuT) の会則を掲載しています。',
};


/**
 * 条文に含まれる文を並べる。
 *
 * @param properties - プロパティ
 * @returns 文の要素
 */
function Sentences({ sentence }: { sentence: LawSentence }): JSX.Element {
  return (
    <>
      {(Array.isArray(sentence) ? sentence : [sentence]).map((text, index) => <span key={index}>{text}</span>)}
    </>
  );
}


/**
 * 号の文を並べる。列に分かれている場合は、全角の空白で区切る。
 *
 * @param properties - プロパティ
 * @returns 文の要素
 */
function ItemSentence({ sentence }: {
  sentence: NonNullable<LawParagraph['Item']>[number]['ItemSentence'];
}): JSX.Element {
  if ('Sentence' in sentence) {
    return <Sentences sentence={sentence.Sentence} />;
  }
  return (
    <>
      {sentence.Column.map((column, index) => (
        <Fragment key={index}>
          {index > 0 ? '\u{3000}' : ''}
          <span>{column.Sentence}</span>
        </Fragment>
      ))}
    </>
  );
}


export default async function BylawsPage(): Promise<JSX.Element> {
  const buffer = await readFile('public/bylaws_20260925.xml');
  const parser = new XMLParser();
  const xml: LawXml = parser.parse(buffer.toString());
  const law = xml.Law;
  const siteUrl = getSiteUrl();
  return (
    <div className="space-y-8 z-50 pt-20">
      {siteUrl && <JsonLd nodes={[toBreadcrumbList(siteUrl, [{ name: '会則', path: '/bylaws' }])]} />}
      <article className={KleeOne.className}>
        <p className="text-right">{law.LawNum}</p>
        <h1 className="text-2xl font-extrabold"> {law.LawBody.LawTitle}</h1>
        {/* eslint-disable-next-line no-irregular-whitespace */}
        <p className="text-right">最終施行日　令和8年9月25日</p>
        <section>
          {law.LawBody.MainProvision.Chapter.map((chapter, index_c) => (
            <section key={`chapter-${index_c}`} className="my-4">
              <h2 className="mb-2 text-xl font-extrabold">{chapter.ChapterTitle}</h2>
              {chapter.Article.map((article, index_a) => (
                <section key={`article-${index_a}`} className="my-2">
                  <p className="before:content-['　'] italic">{article.ArticleCaption}</p>
                  {(Array.isArray(article.Paragraph)
                    ? article.Paragraph : [article.Paragraph]
                  ).map((paragraph, index_p) => (
                    <section
                      key={`article-${index_a}-${index_p}`}
                      style={{
                        marginLeft: (() => {
                          if (index_p === 0) {
                            return '0';
                          }
                          let depth = 2 + article.ArticleTitle.length - 3; // 3は「第◯条」
                          // 第十項以降は前の項と文頭を揃えるため1字分戻す
                          if (index_p > 8) {
                            depth -= 1;
                          }
                          return `${depth}em`;
                        })(),
                      }}
                    >
                      <p key={`article-${index_a}-${index_p}`}>
                        <span className="font-bold">
                          {index_p === 0 ? article.ArticleTitle : paragraph.ParagraphNum}
                          {/* eslint-disable-next-line no-irregular-whitespace */}
                        </span>　<Sentences sentence={paragraph.ParagraphSentence.Sentence} />
                      </p>
                      {paragraph.Item && (
                        <ul style={{ marginLeft: (() => {
                          let depth = 2;
                          if (index_p === 0) {
                            depth += 2 + article.ArticleTitle.length - 3; // 3は「第◯条」
                          }
                          return `${depth}em`;
                        })() }}>
                          {/* eslint-disable-next-line unicorn/name-replacements */}
                          {paragraph.Item.map((item, index_i) => (
                            <li key={`article-${index_a}-${index_p}-${index_i}`}>
                              {/* eslint-disable-next-line no-irregular-whitespace */}
                              <span className="font-semibold">{item.ItemTitle}</span>　<ItemSentence
                                sentence={item.ItemSentence}
                              />
                              {item.Subitem1 && (
                                <ul>
                                  {item.Subitem1.map((subitem1, index_s) => (
                                    <li key={`article-${index_a}-${index_p}-${index_i}-${index_s}`} className="ml-8">
                                      {/* eslint-disable-next-line no-irregular-whitespace */}
                                      <span className="font-semibold">{subitem1.Subitem1Title}</span>　<Sentences
                                        sentence={subitem1.Subitem1Sentence.Sentence}
                                      />
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  ))
                  }
                </section>
              ))}
            </section>
          ))}
        </section>
        <section>
          <h2 className="mb-2 text-xl font-extrabold">{law.LawBody.SupplProvision.SupplProvisionLabel}</h2>
          {law.LawBody.SupplProvision.Paragraph.map((paragraph, index_p) => (
            <section key={`suppl-${index_p}`}>
              <p key={`suppl-${index_p}`}>
                <span className="font-semibold">
                  {paragraph.ParagraphNum}
                  {/* eslint-disable-next-line no-irregular-whitespace */}
                </span>　<Sentences sentence={paragraph.ParagraphSentence.Sentence} />
              </p>
              {paragraph.Item && (
                <ul>
                  {/* eslint-disable-next-line unicorn/name-replacements */}
                  {paragraph.Item.map((item, index_i) => (
                    <li key={`suppl-${index_p}-${index_i}`}>
                      {/* eslint-disable-next-line no-irregular-whitespace */}
                      <span className="font-semibold">{item.ItemTitle}</span>　<ItemSentence
                        sentence={item.ItemSentence}
                      />
                      {item.Subitem1 && (
                        <ul>
                          {item.Subitem1.map((subitem1, index_s) => (
                            <li key={`suppl-${index_p}-${index_i}-${index_s}`}>
                              {/* eslint-disable-next-line no-irregular-whitespace */}
                              <span>{subitem1.Subitem1Title}</span>　<Sentences
                                sentence={subitem1.Subitem1Sentence.Sentence}
                              />
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </section>
      </article>
      <div>
        <p>
          XML形式の会則ファイルは
          <Link href="/bylaws_20260925.xml" target="_blank" className="text-blue-400 hover:underline">こちら</Link>
          からダウンロードできます。形式は
          <Link
            href="https://laws.e-gov.go.jp/docs/law-data-basic/419a603-xml-schema-for-japanese-law/"
            target="_blank"
            className="text-blue-400 hover:underline"
          >法令標準XMLスキーマ</Link>
          に準拠しています。
        </p>
        <p>
          本会則に関するお問い合わせは、本サイトの
          <Link href="/contact" target="_blank" className="text-blue-400 hover:underline">お問い合わせフォーム</Link>
          からお願いいたします。
        </p>
      </div>
    </div>
  );
}
