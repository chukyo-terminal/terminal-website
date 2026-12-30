// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import type { LucideIcon } from 'lucide-react';
import type { JSX, ReactNode } from 'react';


/**
 * お問い合わせのページの見出し。
 *
 * @param properties - プロパティ
 * @returns 見出しの要素
 */
export default function ContactHeading({ icon: Icon, children }: {
  icon: LucideIcon;
  children: ReactNode;
}): JSX.Element {
  return (
    <div className="space-y-3 md:space-y-4">
      <h1 className="flex items-center text-3xl font-bold text-emerald-400 md:text-4xl">
        <Icon className="mr-2 h-6 w-6 md:h-8 md:w-8" aria-hidden />
        {children}
      </h1>
      <div className="h-1 w-16 rounded bg-emerald-400 md:w-20" />
    </div>
  );
}
