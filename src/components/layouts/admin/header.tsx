// SPDX-FileCopyrightText: 2025 LimeIvy <raimu10311221@yahoo.co.jp>
// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { signOut } from 'next-auth/react';

import Header from '@/components/layouts/header';

import type { NavigationItem } from '@/components/layouts/header';
import type { JSX } from 'react';


const NAV_ITEMS: readonly (NavigationItem & {
  /** 管理者にだけ表示するかどうか */
  isAdminOnly?: boolean;
})[] = [
  { name: 'ホーム', href: '/admin/control' },
  { name: '活動実績管理', href: '/admin/control/achievements', isAdminOnly: true },
  { name: '投稿管理', href: '/admin/control/posts' },
  { name: 'レビュー', href: '/admin/control/reviews' },
  { name: 'Q&A管理', href: '/admin/control/faq', isAdminOnly: true },
  { name: 'お問い合わせ管理', href: '/admin/control/contact', isAdminOnly: true },
  { name: 'プロフィール', href: '/admin/control/profile' },
  { name: 'ログアウト', href: '#', onClick: () => signOut({ callbackUrl: '/' }) },
];


/**
 * 管理画面のヘッダー。
 *
 * @param properties - プロパティ
 * @returns ヘッダー
 */
export default function AdminHeader({ isAdmin }: { isAdmin: boolean }): JSX.Element {
  return (
    <Header
      items={NAV_ITEMS.filter((item) => isAdmin || !item.isAdminOnly)}
      // 管理者は項目が多く、`lg` では1行に収まらない
      breakpoint={isAdmin ? 'xl' : 'lg'}
    />
  );
}
