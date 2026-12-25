'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { ArrowRight, Mail } from 'lucide-react';

import { BOOT_COMPLETE_EVENT } from '@/components/elements/loadingScreen';
import { FiraCode } from '@/styles/font';

import type { JSX } from 'react';


/**
 * 入力の演出で表示するコマンド。
 */
const COMMAND = './welcome.sh';


/**
 * 1文字を入力する間隔（ms）。
 */
const TYPING_INTERVAL = 70;


/**
 * 活動情報の要約。対象は会則第六条に基づく。
 */
const SUMMARY_ITEMS = [
  { label: '活動日', value: '毎週金曜日 17:00〜' },
  { label: '場所', value: '11号館4階' },
  { label: '対象', value: '中京大学の学生', note: '課程・学年不問' },
];


/**
 * トップページのファーストビュー。
 *
 * ブート画面が閉じるとコマンドの入力を演出し、入力が終わると見出しを表示する。
 * JavaScript が無効な環境や、視差効果を減らす設定の環境では、最初からすべて表示する。
 *
 * @returns ファーストビューの要素
 */
export default function Hero(): JSX.Element {
  const [typedLength, setTypedLength] = useState(COMMAND.length);
  const isTyping = typedLength < COMMAND.length;

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | undefined;

    const startTyping = (): void => {
      if (globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
      }

      clearInterval(intervalId);
      let length = 0;
      setTypedLength(length);
      intervalId = setInterval(() => {
        length += 1;
        setTypedLength(length);
        if (length >= COMMAND.length) {
          clearInterval(intervalId);
        }
      }, TYPING_INTERVAL);
    };

    globalThis.addEventListener(BOOT_COMPLETE_EVENT, startTyping);
    return () => {
      globalThis.removeEventListener(BOOT_COMPLETE_EVENT, startTyping);
      clearInterval(intervalId);
    };
  }, []);

  return (
    <div className="space-y-10 md:space-y-14">
      <div className="space-y-6 md:space-y-8">
        <p className={`${FiraCode.className} text-sm text-gray-400 md:text-base`} aria-hidden>
          <span className="text-emerald-400">guest@terminal</span>
          :~$
          {' '}
          <span className="text-gray-100">{COMMAND.slice(0, typedLength)}</span>
          <span
            className={
              'ml-0.5 inline-block h-[1.1em] w-[0.55em] translate-y-[0.2em] bg-emerald-400 '
              + 'motion-safe:animate-pulse'
            }
          />
        </p>

        <div className={`space-y-4 ${isTyping ? 'opacity-0' : 'opacity-100 transition-opacity duration-300'}`}>
          <h1>
            <span className="block text-sm text-gray-300 md:text-lg">中京大学プログラミングサークル</span>
            <span className={`${FiraCode.className} block text-5xl font-bold text-emerald-400 md:text-8xl`}>
              Terminal<span className="text-3xl md:text-6xl font-normal">(CuT)</span>
            </span>
          </h1>
          {/*
          <p className="text-xl font-medium leading-relaxed md:text-3xl">
            <span className="inline-block">仲間とつくって、</span>
            <span className="inline-block">ハッカソンで賞を獲りにいく。</span>
          </p>
          */}
        </div>

        <div className="flex flex-wrap gap-2 md:gap-3">
          <Link
            href="/contact"
            className={
              'inline-flex items-center rounded-md bg-emerald-700 px-4 py-3 md:px-5 font-medium text-white '
              + 'transition-colors duration-200 hover:bg-emerald-600'
            }
          >
            <Mail className="mr-2 h-5 w-5" aria-hidden />
            入会・お問い合わせ
          </Link>
          <Link
            href="/achievements"
            className={
              'inline-flex items-center rounded-md border border-gray-600 px-4 py-3 md:px-5 font-medium text-gray-100 '
              + 'transition-colors duration-200 hover:border-emerald-400 hover:text-emerald-400'
            }
          >
            活動実績
            <ArrowRight className="ml-2 h-5 w-5" aria-hidden />
          </Link>
        </div>
      </div>

      <dl
        className={
          'divide-y divide-gray-700 border-y border-gray-700 '
          + 'md:grid md:grid-cols-3 md:divide-x md:divide-y-0'
        }
      >
        {SUMMARY_ITEMS.map((item) => (
          <div key={item.label} className="flex items-baseline gap-4 py-3 md:block md:px-6 md:py-5 md:first:pl-0">
            <dt className="w-14 shrink-0 text-sm text-gray-400 md:w-auto">{item.label}</dt>
            <dd className="font-medium md:mt-1 md:text-xl">
              {item.value}
              {item.note && <span className="ml-2 inline-block text-sm font-normal text-gray-400">{item.note}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
