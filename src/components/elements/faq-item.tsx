// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { ChevronDown } from 'lucide-react';

import '@/styles/markdown.css';

import type { JSX } from 'react';


/**
 * 開閉できる質問と回答。
 *
 * @param properties - プロパティ（`answerHtml` には `faqMarkdownIt` で変換した HTML を指定する）
 * @returns 質問と回答の要素
 */
export default function FaqItem({ id, question, answerHtml }: {
  id?: string;
  question: string;
  answerHtml: string;
}): JSX.Element {
  return (
    <details
      id={id}
      className={
        'group scroll-mt-24 rounded-lg border border-gray-700 bg-gray-800/60 transition-colors '
        + 'open:border-emerald-500/60'
      }
    >
      <summary
        className={
          'flex cursor-pointer list-none items-start gap-3 rounded-lg p-4 md:p-5 hover:bg-gray-800 '
          + '[&::-webkit-details-marker]:hidden'
        }
      >
        <span className="font-bold text-emerald-400" aria-hidden>Q.</span>
        <span className="min-w-0 flex-1 break-words font-semibold">{question}</span>
        <ChevronDown
          className="mt-0.5 h-5 w-5 shrink-0 text-gray-400 transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="flex gap-3 border-t border-gray-700 p-4 md:p-5">
        <span className="font-bold text-gray-400" aria-hidden>A.</span>
        <div
          className="markdown-body min-w-0 flex-1 text-gray-300"
          dangerouslySetInnerHTML={{ __html: answerHtml }}
        />
      </div>
    </details>
  );
}
