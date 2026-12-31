// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>

import type React from 'react';
import type { Metadata } from 'next';
import '@/styles/globals.css';

import Footer from '@/components/layouts/footer';
import Header from '@/components/layouts/header';
import { SITE_TITLE } from '@/utils/json-ld';

import type { JSX } from 'react';
import type { RootLayoutProps } from '@/types';


export const metadata: Metadata = {
  title: SITE_TITLE,
  description: 'プログラミングに興味を持つ中京大生のためのサークル',
};


const NAV_ITEMS = [
  { name: '概要', href: '/#overview' },
  { name: '活動実績', href: '/achievements' },
  { name: '投稿', href: '/posts' },
  { name: 'Q&A', href: '/faq' },
  { name: 'お問い合わせ', href: '/contact' },
  { name: 'クレジット', href: '/credits' },
];


/**
 * 全ページ共通のレイアウトを構成する。
 *
 * @param param0 - 子要素
 * @returns 生成したページ
 */
export default function RootLayout({ children }: RootLayoutProps): JSX.Element {
  return (
    <div className="flex flex-col min-h-screen">
      <Header items={NAV_ITEMS} breakpoint="md" />
      <main className="container mx-auto px-4 py-16 space-y-32">
        {children}
      </main>
      <Footer className="mt-auto" />
    </div>
  );
}
