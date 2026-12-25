'use client';

import { motion } from 'framer-motion';
import { ArrowRight, Mail } from 'lucide-react';
import Link from 'next/link';

export default function Contact() {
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
          <Mail className="mr-2 h-8 w-8" aria-hidden />
          お問い合わせ
        </h2>
        <div className="h-1 w-20 bg-emerald-400 rounded"></div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        viewport={{ once: true }}
        className="space-y-6"
      >
        <div className="space-y-2 leading-relaxed text-gray-300">
          <p>入会のご希望やご質問は、お問い合わせフォームからご連絡ください。48時間以内に返信いたします。</p>
          <p>
            入会をご希望の方は、事前に
            <Link href="/bylaws" className="text-emerald-300 underline hover:text-emerald-200">会則</Link>
            をご一読ください。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Link
            href="/contact"
            className={
              'inline-flex items-center rounded-md bg-emerald-700 px-5 py-3 font-medium text-white '
              + 'transition-colors duration-200 hover:bg-emerald-600'
            }
          >
            お問い合わせフォームへ
            <ArrowRight className="ml-2 h-5 w-5" aria-hidden />
          </Link>
          <p className="text-sm text-gray-400">メールアドレスの認証が必要です</p>
        </div>
      </motion.div>
    </div>
  );
}
