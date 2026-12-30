// SPDX-FileCopyrightText: 2025 LimeIvy <raimu10311221@yahoo.co.jp>
// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>

import { BookOpen, Laptop, Trophy, Users } from 'lucide-react';

import Reveal from '@/components/elements/reveal';
import SectionHeading from '@/components/elements/section-heading';

export default function Activities() {
  const activities = [
    {
      title: 'ハッカソンでの受賞を目指す',
      description:
        '外部ハッカソンに積極的に参加し、チームで協力して賞を獲得することを目標としています。実践的な経験を通じて、問題解決能力やプログラミング技術を磨きます。',
      icon: <Trophy className="h-10 w-10 text-emerald-400" />,
      image: '/placeholder.svg?height=200&width=400',
    },
    {
      title: '勉強会の開催',
      description:
        'サークル内で、最新の技術やトピックに関する勉強会を定期的に開催します。コーディングはもちろん、資格試験の対策なども行います。',
      icon: <BookOpen className="h-10 w-10 text-emerald-400" />,
      image: '/placeholder.svg?height=200&width=400',
    },
    {
      title: 'サークル内ミニハッカソン',
      description:
        '1ヶ月程度の期間でグループを組み、共同開発プロジェクトに取り組みます。最後に成果発表会を行い、お互いの成長を確認します。',
      icon: <Users className="h-10 w-10 text-emerald-400" />,
      image: '/placeholder.svg?height=200&width=400',
    },
  ];

  return (
    <div className="space-y-8 z-50">
      <Reveal>
        <SectionHeading icon={Laptop}>活動内容</SectionHeading>
      </Reveal>

      <div className="space-y-16">
        {activities.map((activity, index) => (
          <Reveal
            key={activity.title}
            from={{ y: 30 }}
            duration={0.6}
            delay={index * 0.2}
            className={`flex flex-col ${index % 2 === 0 ? 'md:flex-row' : 'md:flex-row-reverse'} gap-8 items-center`}
          >
            <div className="w-full md:w-1/2 space-y-4">
              <div className="flex items-center space-x-3">
                {activity.icon}
                <h3 className="text-2xl font-bold">{activity.title}</h3>
              </div>
              <p className="text-gray-300 leading-relaxed">{activity.description}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
