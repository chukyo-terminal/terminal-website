// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>
// SPDX-FileCopyrightText: 2025 LimeIvy <raimu10311221@yahoo.co.jp>

import Link from 'next/link';

import ScrollGear from '@/components/scrollGear';

import type { JSX } from 'react';


export default function Footer({ className }: { className?: string }): JSX.Element {
  return (
    <footer className={`bottom-0 w-full border-t border-gray-800 py-6 bg-gray-900 ${className}`}>
      <div className="container mx-auto space-y-2 px-4 text-center text-gray-400">
        <p>&copy; 2025-2026 Chukyo University Terminal. All rights reserved.</p>
        <Link href="/credits" className="inline-block py-1 text-sm hover:text-emerald-400 hover:underline">
          クレジット
        </Link>
      </div>
      <ScrollGear />
    </footer>
  );
}
