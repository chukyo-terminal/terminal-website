// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import Link from 'next/link';
import { Code } from 'lucide-react';

import Reveal from '@/components/elements/reveal';
import SectionHeading from '@/components/elements/section-heading';

import type { JSX } from 'react';

export default function BylawsSection(): JSX.Element {
  return (
    <div className="space-y-8 z-50">
      <Reveal>
        <SectionHeading icon={Code}>会則</SectionHeading>
      </Reveal>

      <Reveal delay={0.2}>
        <p className="text-gray-300 mb-6">
          本会の会則は<Link href="/bylaws" className="text-blue-400 hover:underline">こちら</Link>からご確認いただけます。
          加入をご希望の方はお申し込み前にご一読ください。
        </p>
      </Reveal>
    </div>
  );
}
