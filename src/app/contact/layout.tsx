// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>

import type React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import '@/styles/globals.css';

import Logo from '@/components/elements/logo';
import { SITE_TITLE } from '@/utils/json-ld';

import type { JSX } from 'react';
import type { RootLayoutProps } from '@/types';


export const metadata: Metadata = {
  title: `お問い合わせ | ${SITE_TITLE}`,
};


/**
 * 問い合わせフォーム専用のレイアウトを構成する。
 *
 * @param param0 - 子要素
 * @returns 生成したページ
 */
export default function RootLayout({ children }: RootLayoutProps): JSX.Element {
  return (
    <>
      <div className="container mx-auto px-4 pb-4 mt-4 md:mt-8 item-center justify-center flex">
        <Link href="/" className="py-6 md:py-8">
          <Logo className="h-auto w-60 md:w-80" />
        </Link>
      </div>
      <main className="container mx-auto px-4 pt-2 md:py-8">
        {children}
      </main>
    </>
  );
}
