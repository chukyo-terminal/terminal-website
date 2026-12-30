// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import Link from 'next/link';

import { ArrowRight } from 'lucide-react';

import SectionHeading from '@/components/elements/section-heading';

import type { LucideIcon } from 'lucide-react';
import type { JSX, ReactNode } from 'react';


/**
 * 見出しと、一覧ページへの誘導。
 */
export type LinkedSectionHeading = {
  icon: LucideIcon;
  title: string;
  href: string;
  linkLabel: string;
};


/**
 * 一覧ページへ誘導するセクション。
 *
 * @param properties - プロパティ
 * @returns 見出しと内容の要素
 */
export default function LinkedSection({ heading, children }: {
  heading: LinkedSectionHeading;
  children: ReactNode;
}): JSX.Element {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <SectionHeading icon={heading.icon}>{heading.title}</SectionHeading>
        <Link href={heading.href} className="inline-flex items-center py-1 text-emerald-300 hover:underline">
          {heading.linkLabel}
          <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
        </Link>
      </div>
      {children}
    </div>
  );
}
