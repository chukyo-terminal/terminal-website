// SPDX-FileCopyrightText: 2025 LimeIvy <raimu10311221@yahoo.co.jp>
// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>

import { Terminal, TrendingUp, Code, Users } from 'lucide-react';

import Reveal from '@/components/elements/reveal';
import SectionHeading from '@/components/elements/section-heading';

const FEATURES = [
  { icon: TrendingUp, title: '技術力向上', description: '最新の技術トレンドを学び、実践的なスキルを磨きます' },
  { icon: Code, title: 'チーム開発', description: '協力してプロジェクトを完成させる経験を積みます' },
  { icon: Users, title: 'コミュニティ', description: '同じ興味を持つ仲間と交流し、知識を共有します' },
];


export default function Overview() {
  return (
    <div className="space-y-8 z-50">
      <Reveal>
        <SectionHeading icon={Terminal}>サークル概要</SectionHeading>
      </Reveal>

      <Reveal
        delay={0.2}
        className="bg-gray-800 border border-gray-700 rounded-lg p-6 shadow-lg"
      >
        <div className="prose prose-invert max-w-none">
          <p className="text-lg leading-relaxed mb-4">
            Terminalは、プログラミングに興味を持つ学生が集まる中京大学公認の学生団体です。私たちは、実践的なスキルを身につけ、ハッカソンで賞を獲得することを目指しています。
          </p>

          <div className="grid md:grid-cols-3 gap-6 mt-8">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="bg-gray-900 p-5 rounded-lg border border-gray-700 flex flex-col items-center text-center"
              >
                <Icon className="h-10 w-10 text-emerald-400 mb-3" />
                <h3 className="text-xl font-semibold mb-2">{title}</h3>
                <p className="text-gray-400">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </Reveal>
    </div>
  );
}
