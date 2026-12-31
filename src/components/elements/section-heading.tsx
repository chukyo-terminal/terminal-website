// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import type { LucideIcon } from 'lucide-react';
import type { JSX, ReactNode } from 'react';


/**
 * 公開ページの見出し。
 *
 * @param properties - プロパティ
 * @returns 見出しの要素
 */
export default function SectionHeading({ icon: Icon, level: Heading = 'h2', children }: {
  icon: LucideIcon;
  level?: 'h1' | 'h2';
  children: ReactNode;
}): JSX.Element {
  return (
    <div className="space-y-4">
      <Heading className="flex items-center text-4xl font-bold text-emerald-400">
        <Icon className="mr-2 h-8 w-8 shrink-0" aria-hidden />
        {children}
      </Heading>
      <div className="h-1 w-20 rounded bg-emerald-400" />
    </div>
  );
}
