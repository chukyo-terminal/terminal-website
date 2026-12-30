// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import Link from 'next/link';

import { ArrowLeft } from 'lucide-react';

import type { JSX, MouseEventHandler, ReactNode } from 'react';


/**
 * 上の階層のページに戻るリンク。
 *
 * @param properties - プロパティ
 * @returns リンク
 */
export default function BackLink({ href, onClick, children }: {
  href: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  children: ReactNode;
}): JSX.Element {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="inline-flex w-fit items-center gap-1 text-sm text-gray-400 hover:text-emerald-400"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden />
      {children}
    </Link>
  );
}
