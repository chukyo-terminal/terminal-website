// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { motion } from 'framer-motion';

import type { JSX, ReactNode } from 'react';


/**
 * 画面内に入ったときに、一度だけずらしながら表示する。
 *
 * @param properties - プロパティ
 * @returns 要素
 */
export default function Reveal({ from = { y: 20 }, duration = 0.5, delay = 0, className, children }: {
  /** 表示する前のずれ（px） */
  from?: { x?: number; y?: number };
  /** 表示にかける時間（秒） */
  duration?: number;
  /** 表示を始めるまでの時間（秒） */
  delay?: number;
  className?: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <motion.div
      initial={{ opacity: 0, ...from }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration, delay }}
      viewport={{ once: true }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
