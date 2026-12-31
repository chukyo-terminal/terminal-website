// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>
// SPDX-FileCopyrightText: 2025 LimeIvy <raimu10311221@yahoo.co.jp>

import ScrollGear from '@/components/scrollGear';
import { getLastUpdatedYear } from '@/utils/last-updated-year';

import type { JSX } from 'react';


export default async function Footer({ className }: { className?: string }): Promise<JSX.Element> {
  const lastUpdatedYear = await getLastUpdatedYear();

  return (
    <footer className={`bottom-0 w-full border-t border-gray-800 py-6 bg-gray-900 ${className}`}>
      <div className="container mx-auto px-4 text-center text-gray-400">
        <p>&copy; 2025-{lastUpdatedYear} Chukyo University Terminal. All rights reserved.</p>
      </div>
      <ScrollGear />
    </footer>
  );
}
