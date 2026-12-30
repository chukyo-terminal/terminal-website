// SPDX-FileCopyrightText: 2025 LimeIvy <raimu10311221@yahoo.co.jp>
// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>

import { MapPin } from 'lucide-react';

import Reveal from '@/components/elements/reveal';
import SectionHeading from '@/components/elements/section-heading';

export default function Location() {
  return (
    <div className="space-y-8  z-50">
      <Reveal>
        <SectionHeading icon={MapPin}>活動場所</SectionHeading>
      </Reveal>

      <div className="grid md:grid-cols-2 gap-8">
        <Reveal from={{ x: -30 }} duration={0.6} className="space-y-4">
          <div className="bg-gray-800 border border-gray-700 rounded-lg p-6 shadow-lg">
            <h3 className="text-xl font-bold">11号館4階</h3>
            <p className="text-gray-400 mt-2">
              主な活動場所は11号館4階の共有スペースです。
            </p>

            <div className="mt-6 space-y-3">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-emerald-400 rounded-full"></div>
                <p className="text-gray-300">金曜日: 17:00から</p>
              </div>
            </div>

            <div className="mt-6 p-4 bg-gray-900 rounded border border-gray-700">
              <p className="text-sm text-gray-400">
                <span className="text-emerald-400 font-semibold">注意:</span>{' '}
                活動時間外に活動場所に入ることは禁止です。
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
