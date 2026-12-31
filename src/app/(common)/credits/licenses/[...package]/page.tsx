// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { notFound } from 'next/navigation';

import { Package } from 'lucide-react';

import BackLink from '@/components/elements/back-link';
import JsonLd from '@/components/elements/json-ld';
import NewTabLink from '@/components/elements/new-tab-link';
import SectionHeading from '@/components/elements/section-heading';
import { packages } from '@/generated/licenses.mjs';
import { toBreadcrumbList, SITE_TITLE } from '@/utils/json-ld';
import { getSiteUrl } from '@/utils/site-url';

import { formatLicenseName, getLicensePath } from '../../_lib/license';

import type { JSX } from 'react';
import type { Metadata } from 'next';
import type { LicensedPackage } from '@/generated/licenses.mjs';


type PageProperties = {
  /** `名前@バージョン`（名前に `/` を含むことがある） */
  params: Promise<{ package: string[] }>;
};


const PACKAGES = new Map(packages.map((item) => [`${item.name}@${item.version}`, item]));


/**
 * URL のパスに対応するパッケージを探す。
 *
 * @param segments - URL のパスを `/` で区切ったもの
 * @returns パッケージ（見つからない場合や、パスの形式が不正な場合は `undefined`）
 */
function findPackage(segments: string[]): LicensedPackage | undefined {
  try {
    return PACKAGES.get(decodeURIComponent(segments.join('/')));
  } catch {
    return undefined;
  }
}


export async function generateMetadata({ params }: PageProperties): Promise<Metadata> {
  const { package: segments } = await params;
  const item = findPackage(segments);
  return { title: `${item ? `${item.name}のライセンス` : 'クレジット'} | ${SITE_TITLE}` };
}


/**
 * ライセンスなどの全文を、改行を保って表示する。
 *
 * @param properties - プロパティ
 * @returns 全文の要素
 */
function LicenseText({ children }: { children: string }): JSX.Element {
  return (
    <pre className="font-sans text-sm leading-relaxed whitespace-pre-wrap text-gray-300 wrap-anywhere">{children}</pre>
  );
}


/**
 * 使用しているOSSのライセンスの全文を表示する。
 *
 * @param properties - プロパティ
 * @returns 生成したページ
 */
export default async function PackageLicensePage({ params }: PageProperties): Promise<JSX.Element> {
  const { package: segments } = await params;
  const item = findPackage(segments);
  if (!item) {
    notFound();
  }
  const { name, version, license, licenseText, noticeText, additionalText } = item;
  const siteUrl = getSiteUrl();

  return (
    <div className="space-y-8 z-50 pt-20">
      {siteUrl && (
        <JsonLd
          nodes={[
            toBreadcrumbList(siteUrl, [
              { name: 'クレジット', path: '/credits' },
              { name, path: getLicensePath(item) },
            ]),
          ]}
        />
      )}
      <BackLink href="/credits">クレジット</BackLink>
      <div className="space-y-4">
        <SectionHeading icon={Package} level="h1">
          <span className="min-w-0 wrap-anywhere">{name}</span>
        </SectionHeading>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-gray-400">
          <p>{version} / {formatLicenseName(license)}</p>
          <NewTabLink href={`https://www.npmjs.com/package/${name}/v/${version}`}>npm</NewTabLink>
        </div>
      </div>

      <section aria-label="ライセンスの全文" className="max-w-3xl space-y-4">
        {additionalText && <p className="text-sm text-gray-300">{additionalText}</p>}
        {licenseText
          ? <LicenseText>{licenseText}</LicenseText>
          : <p className="text-gray-400">このパッケージには、ライセンスの全文が含まれていません。</p>}
      </section>

      {noticeText && (
        <section className="max-w-3xl space-y-4 border-t border-gray-800 pt-8">
          <h2 className="text-2xl font-bold">NOTICE</h2>
          <LicenseText>{noticeText}</LicenseText>
        </section>
      )}
    </div>
  );
}
