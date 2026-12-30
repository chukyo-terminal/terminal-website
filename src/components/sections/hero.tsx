// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { ArrowRight, Mail } from 'lucide-react';

import Christmas from '@/components/elements/christmas';
import { BOOT_COMPLETE_EVENT, isBooting } from '@/components/elements/loadingScreen';
import { FiraCode } from '@/styles/font';
import { isChristmas } from '@/utils/date';

import type { JSX } from 'react';


/**
 * 入力の演出で表示するコマンド。
 */
const COMMAND = './welcome.sh';


/**
 * クリスマス限定の隠しコマンド。
 */
const CHRISTMAS_COMMAND = './xmas.sh';


/**
 * クリスマス限定の隠しコマンドを実行するキー入力。
 */
const CHRISTMAS_KEYS = 'xmas';


/**
 * 管理画面を開く隠しコマンド。キー入力も同じ文字列とする。
 */
const LOGIN_COMMAND = 'login';


/**
 * 管理画面のパス。ログインしていない場合は、Proxy がログインに転送する。
 */
const ADMIN_PATH = '/admin/control';


/**
 * 隠しコマンドの判定のために保持するキー入力の文字数。
 */
const KEY_BUFFER_LENGTH = Math.max(CHRISTMAS_KEYS.length, LOGIN_COMMAND.length);


const unsubscribe = (): void => {};
const subscribeNothing = (): (() => void) => unsubscribe;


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
 * `login` と入力すると、管理画面に移動する。
 * クリスマスの期間中は、プロンプトを押すか `xmas` と入力すると、隠しコマンドを実行する（もう一度行うと元に戻す）。
 *
 * @returns ファーストビューの要素
 */
export default function Hero(): JSX.Element {
  const [command, setCommand] = useState(COMMAND);
  const [typedLength, setTypedLength] = useState(COMMAND.length);
  const intervalReference = useRef<ReturnType<typeof setInterval>>(undefined);
  // サーバーとブラウザで日付がずれても不整合にならないよう、ハイドレーション後に判定する
  const christmas = useSyncExternalStore(subscribeNothing, () => isChristmas(new Date()), () => false);

  const isTyping = typedLength < command.length;
  const isChristmasCommand = command === CHRISTMAS_COMMAND;

  const typeCommand = useCallback((nextCommand: string, onTyped?: () => void): void => {
    clearInterval(intervalReference.current);
    setCommand(nextCommand);
    if (globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTypedLength(nextCommand.length);
      onTyped?.();
      return;
    }

    let length = 0;
    setTypedLength(length);
    intervalReference.current = setInterval(() => {
      length += 1;
      setTypedLength(length);
      if (length >= nextCommand.length) {
        clearInterval(intervalReference.current);
        onTyped?.();
      }
    }, TYPING_INTERVAL);
  }, []);

  const resetCommand = useCallback((): void => {
    clearInterval(intervalReference.current);
    setCommand(COMMAND);
    setTypedLength(COMMAND.length);
  }, []);

  const toggleChristmas = useCallback((): void => {
    if (isChristmasCommand) {
      resetCommand();
      return;
    }
    typeCommand(CHRISTMAS_COMMAND);
  }, [isChristmasCommand, resetCommand, typeCommand]);

  const login = useCallback((): void => {
    // ログインは Kerberos の認証を伴う Route Handler のため、画面遷移ではなくページごと読み込む
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    typeCommand(LOGIN_COMMAND, () => globalThis.location.assign(ADMIN_PATH));
  }, [typeCommand]);

  useEffect(() => {
    const handleBootComplete = (): void => typeCommand(COMMAND);

    globalThis.addEventListener(BOOT_COMPLETE_EVENT, handleBootComplete);
    return () => {
      globalThis.removeEventListener(BOOT_COMPLETE_EVENT, handleBootComplete);
      clearInterval(intervalReference.current);
    };
  }, [typeCommand]);

  useEffect(() => {
    // 管理画面から「戻る」で復元されたときに、入力した `login` が残らないようにする
    const handlePageShow = (event: PageTransitionEvent): void => {
      if (event.persisted) {
        resetCommand();
      }
    };

    globalThis.addEventListener('pageshow', handlePageShow);
    return () => globalThis.removeEventListener('pageshow', handlePageShow);
  }, [resetCommand]);

  useEffect(() => {
    let keys = '';
    const handleKeyDown = (event: KeyboardEvent): void => {
      // ブート画面の表示中は、プロンプトが見えないため受け付けない
      if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1 || isBooting()) {
        return;
      }
      keys = (keys + event.key.toLowerCase()).slice(-KEY_BUFFER_LENGTH);
      if (keys.endsWith(LOGIN_COMMAND)) {
        keys = '';
        login();
      } else if (christmas && keys.endsWith(CHRISTMAS_KEYS)) {
        keys = '';
        toggleChristmas();
      }
    };

    globalThis.addEventListener('keydown', handleKeyDown);
    return () => globalThis.removeEventListener('keydown', handleKeyDown);
  }, [christmas, login, toggleChristmas]);

  const prompt = (
    <>
      <span className="text-emerald-400">guest@terminal</span>
      :~$
      {' '}
      <span className="text-gray-100">{command.slice(0, typedLength)}</span>
      <span
        className={
          'ml-0.5 inline-block h-[1.1em] w-[0.55em] translate-y-[0.2em] bg-emerald-400 '
          + 'motion-safe:animate-pulse'
        }
      />
    </>
  );
  const promptClassName = `${FiraCode.className} text-sm text-gray-400 md:text-base`;

  return (
    <div className="space-y-10 md:space-y-14">
      <div className="space-y-6 md:space-y-8">
        {christmas
          ? (
            <button
              type="button"
              className={`${promptClassName} block cursor-text text-left`}
              onClick={toggleChristmas}
              aria-label={CHRISTMAS_COMMAND}
              aria-pressed={isChristmasCommand}
            >
              {prompt}
            </button>
          )
          : <p className={promptClassName} aria-hidden>{prompt}</p>}

        {isChristmasCommand && !isTyping && <Christmas />}

        <div className={`space-y-4 ${
          isTyping && command === COMMAND
            ? 'opacity-0'
            : 'opacity-100 transition-opacity duration-300'
        }`}>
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
