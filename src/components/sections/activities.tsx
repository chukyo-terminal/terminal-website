'use client';

import { motion } from 'framer-motion';
import { BookOpen, Laptop, Trophy, Users } from 'lucide-react';

export default function Activities() {
  const activities = [
    {
      title: 'ハッカソンでの受賞を目指す',
      description:
        '外部ハッカソンに積極的に参加し、チームで協力して賞を獲得することを目標としています。実践的な経験を通じて、問題解決能力やプログラミング技術を磨きます。',
      icon: Trophy,
    },
    {
      title: '勉強会の開催',
      description:
        'サークル内で、最新の技術やトピックに関する勉強会を定期的に開催します。コーディングはもちろん、資格試験の対策なども行います。',
      icon: BookOpen,
    },
    {
      title: 'サークル内ミニハッカソン',
      description:
        '1ヶ月程度の期間でグループを組み、共同開発プロジェクトに取り組みます。最後に成果発表会を行い、お互いの成長を確認します。',
      icon: Users,
    },
  ];

  return (
    <div className="space-y-8 z-50">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        viewport={{ once: true }}
        className="space-y-4"
      >
        <h2 className="text-4xl font-bold text-emerald-400 flex items-center">
          <Laptop className="mr-2 h-8 w-8" aria-hidden />
          活動内容
        </h2>
        <div className="h-1 w-20 bg-emerald-400 rounded"></div>
      </motion.div>

      <ul className="grid gap-4 md:grid-cols-3 md:gap-6">
        {activities.map((activity, index) => (
          <motion.li
            key={activity.title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            viewport={{ once: true }}
            className="space-y-3 rounded-lg border border-gray-700 bg-gray-800 p-5"
          >
            <activity.icon className="h-8 w-8 text-emerald-400" aria-hidden />
            <h3 className="text-lg font-bold">{activity.title}</h3>
            <p className="text-sm leading-relaxed text-gray-300">{activity.description}</p>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
