// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { asc, eq } from 'drizzle-orm';
import { MessageCircleQuestionMark } from 'lucide-react';

import FaqItem from '@/components/elements/faq-item';
import LinkedSection from '@/components/elements/linked-section';
import { faqCategoriesTable, faqsTable } from '@/db/schema';
import { db } from '@/lib/drizzle';
import { logger } from '@/lib/logger';
import { faqMarkdownIt } from '@/lib/markdown-it';

import type { LinkedSectionHeading } from '@/components/elements/linked-section';
import type { JSX } from 'react';


/**
 * トップページに表示する件数。
 */
const FAQ_EXCERPT_COUNT = 3;


const HEADING: LinkedSectionHeading = {
  icon: MessageCircleQuestionMark,
  title: 'Q&A',
  href: '/faq',
  linkLabel: 'Q&Aの一覧',
};


/**
 * 表示する質問と回答。
 */
type FaqExcerpt = {
  id: number;
  question: string;
  answer: string;
};


/**
 * 公開中のQ&Aを、`/faq` での表示順に先頭から取得する。失敗してもトップページ全体は表示できるよう、エラーを記録して `null` を返す。
 *
 * @returns 質問と回答。失敗した場合は `null`
 */
async function selectFaqExcerpts(): Promise<FaqExcerpt[] | null> {
  try {
    return await db
      .select({ id: faqsTable.id, question: faqsTable.question, answer: faqsTable.answer })
      .from(faqsTable)
      .innerJoin(faqCategoriesTable, eq(faqsTable.categoryId, faqCategoriesTable.id))
      .where(eq(faqsTable.isPrivate, false))
      .orderBy(
        asc(faqCategoriesTable.sortOrder),
        asc(faqCategoriesTable.id),
        asc(faqsTable.sortOrder),
        asc(faqsTable.id),
      )
      .limit(FAQ_EXCERPT_COUNT);
  } catch (e) {
    logger.error({ err: e }, 'Failed to load FAQ excerpts');
    return null;
  }
}


/**
 * よくある質問の抜粋。
 *
 * @returns Q&Aの要素
 */
export default async function Faq(): Promise<JSX.Element> {
  const faqs = await selectFaqExcerpts();

  return (
    <LinkedSection heading={HEADING}>
      {faqs === null && <p className="text-gray-400">読み込めませんでした。時間をおいて再度お試しください。</p>}
      {faqs?.length === 0 && <p className="text-gray-400">現在、掲載しているQ&Aはありません。</p>}
      {faqs && faqs.length > 0 && (
        <div className="space-y-3">
          {faqs.map((faq) => (
            <FaqItem key={faq.id} question={faq.question} answerHtml={faqMarkdownIt.render(faq.answer)} />
          ))}
        </div>
      )}
    </LinkedSection>
  );
}


/**
 * Q&Aを読み込んでいる間の表示。
 *
 * @returns 見出しと、質問の位置を示す要素
 */
export function FaqFallback(): JSX.Element {
  return (
    <div aria-busy>
      <LinkedSection heading={HEADING}>
        <div className="space-y-3" aria-hidden>
          {Array.from({ length: FAQ_EXCERPT_COUNT }, (_, index) => (
            <div
              key={index}
              className="h-16 rounded-lg border border-gray-700 bg-gray-800/60 motion-safe:animate-pulse"
            />
          ))}
        </div>
      </LinkedSection>
    </div>
  );
}
