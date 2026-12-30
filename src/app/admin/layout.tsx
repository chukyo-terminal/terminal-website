// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { SessionProvider } from 'next-auth/react';

import type { RootLayoutProps } from '@/types';

/**
 * 子要素をそのまま親に渡すためのレイアウトコンポーネント。
 *
 * `SessionProvider` は、画面を開いている間にセッションの有効期限を延長するために使用する。
 *
 * @param param0 - 子要素
 * @returns 子要素
 */
export default function LayoutPassthrough({ children }: RootLayoutProps): React.ReactNode {
  return <SessionProvider>{children}</SessionProvider>;
}
