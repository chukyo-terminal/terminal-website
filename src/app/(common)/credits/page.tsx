// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import Link from 'next/link';

import { Package } from 'lucide-react';

import JsonLd from '@/components/elements/json-ld';
import NewTabLink from '@/components/elements/new-tab-link';
import SectionHeading from '@/components/elements/section-heading';
import { packages } from '@/generated/licenses.mjs';
import { toBreadcrumbList, SITE_TITLE } from '@/utils/json-ld';
import { CONTRIBUTORS, SOURCE_CODE_URL } from '@/utils/project-info';
import { getSiteUrl } from '@/utils/site-url';

import { formatLicenseName, getLicensePath } from './_lib/license';

import type { JSX } from 'react';
import type { Metadata } from 'next';


export const metadata: Metadata = {
  title: `クレジット | ${SITE_TITLE}`,
  description: '中京大学プログラミングサークルTerminalの公式サイトの開発者と、使用しているOSSのライセンスを掲載しています。',
};


/**
 * サイトの開発者と、使用しているOSSの一覧を表示する。
 *
 * @returns 生成したページ
 */
export default function CreditsPage(): JSX.Element {
  const siteUrl = getSiteUrl();

  return (
    <div className="space-y-12 z-50 pt-20">
      {siteUrl && <JsonLd nodes={[toBreadcrumbList(siteUrl, [{ name: 'クレジット', path: '/credits' }])]} />}
      <SectionHeading icon={Package} level="h1">クレジット</SectionHeading>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">開発者</h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {CONTRIBUTORS.map(({ name, url }) => (
            <li key={name}><NewTabLink href={url}>{name}</NewTabLink></li>
          ))}
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">ソースコード</h2>
        <NewTabLink href={SOURCE_CODE_URL}>GitHub</NewTabLink>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">
          使用しているOSS
          <span className="ml-3 text-sm font-normal text-gray-400">{packages.length}件</span>
        </h2>
        <ul className="grid border-t border-gray-800 sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-3">
          {packages.map((item) => (
            <li key={`${item.name}@${item.version}`} className="min-w-0 border-b border-gray-800 py-3">
              {/* 件数が多いため、先読みしない */}
              <Link
                href={getLicensePath(item)}
                prefetch={false}
                className="font-medium text-emerald-400 wrap-anywhere hover:underline"
              >
                {item.name}
              </Link>
              <p className="mt-0.5 text-sm text-gray-400 wrap-anywhere">
                {item.version} / {formatLicenseName(item.license)}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
