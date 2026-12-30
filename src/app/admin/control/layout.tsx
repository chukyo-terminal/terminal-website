// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>

import AdminHeader from '@/components/layouts/admin/header';
import Footer from '@/components/layouts/footer';
import { shouldShowAdminFeatures } from '@/lib/auth';

import type { JSX } from 'react';

import type { RootLayoutProps } from '@/types';


/**
 * 管理者ページのレイアウトを構成する。
 *
 * @param param0 - 子要素
 * @returns 生成したレイアウト
 */
export default async function RootLayout({ children }: RootLayoutProps): Promise<JSX.Element> {
  return (
    <div className="flex flex-col min-h-screen">
      <AdminHeader isAdmin={await shouldShowAdminFeatures()} />
      <main className="container mx-auto px-4 py-16 space-y-32">
        {children}
      </main>
      <Footer className="mt-auto" />
    </div>
  );
}
