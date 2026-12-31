// SPDX-FileCopyrightText: 2025-2027 KATO Hayate <dev@hayatek.jp>

import { Suspense } from 'react';

import Hero from '@/components/sections/hero';
import Highlights, { HighlightsFallback } from '@/components/sections/highlights';
import Overview from '@/components/sections/overview';
import Activities from '@/components/sections/activities';
import Location from '@/components/sections/location';
import Faq, { FaqFallback } from '@/components/sections/faq';
import Contact from '@/components/sections/contact';
import Bylaws from '@/components/sections/bylaws';
import LoadingScreen from '@/components/elements/loadingScreen';
import JsonLd from '@/components/elements/json-ld';
import { SITE_NAME, toOrganization, toWebsite, SITE_TITLE } from '@/utils/json-ld';
import { getFortune, parseOmikujiNumber } from '@/utils/omikuji';
import { getSiteUrl } from '@/utils/site-url';

import type { Metadata } from 'next';
import type { JSX } from 'react';


export const dynamic = 'force-dynamic';


const description
  = '中京大学公式プログラミングサークルTerminal (CuT) のWebサイトです。'
    + '毎週金曜日に豊田キャンパスで活動し、勉強会やチーム開発、ハッカソンに取り組んでいます。課程・学年を問わず入会できます。';


const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  title: SITE_TITLE,
  description,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'ja_JP',
    siteName: SITE_NAME,
    url: '/',
    title: SITE_TITLE,
    description,
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: SITE_TITLE }],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@chukyo_terminal',
  },
};


/**
 * おみくじの番号が付いた URL（`/?omikuji=96`）では、結果の画像をカードに表示する。
 */
export async function generateMetadata({ searchParams }: PageProps<'/'>): Promise<Metadata> {
  const { omikuji } = await searchParams;
  const number = parseOmikujiNumber(omikuji);
  if (number === null) {
    return metadata;
  }
  const title = `おみくじ 第${number}番 【${getFortune(number).name}】 | ${SITE_TITLE}`;
  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      url: `/?omikuji=${number}`,
      title,
      images: [{ url: `/images/omikuji/${number}`, width: 1200, height: 630, alt: title }],
    },
  };
}


export default function Home(): JSX.Element {
  const siteUrl = getSiteUrl();
  return (
    <>
      {siteUrl && <JsonLd nodes={[toWebsite(siteUrl), toOrganization(siteUrl)]} />}
      <LoadingScreen />
      <section id="hero" className="relative z-10 pt-6 md:pt-14">
        <Hero />
      </section>
      <section id="overview" className="pt-20">
        <Overview />
      </section>
      <section id="activities" className="pt-20">
        <Activities />
      </section>
      <section id="highlights" className="relative z-10 pt-20">
        <Suspense fallback={<HighlightsFallback />}>
          <Highlights />
        </Suspense>
      </section>
      <section id="location" className="pt-20">
        <Location />
      </section>
      <section id="faq" className="relative z-10 pt-20">
        <Suspense fallback={<FaqFallback />}>
          <Faq />
        </Suspense>
      </section>
      <section id="contact" className="pt-20">
        <Contact />
      </section>
      <section id="bylaws" className="pt-20 pb-32">
        <Bylaws />
      </section>
    </>
  );
}
