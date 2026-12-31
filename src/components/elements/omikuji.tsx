// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

'use client';

import { useEffect, useRef, useState } from 'react';

import { FiraCode } from '@/styles/font';
import { formatDate } from '@/utils/date';
import {
  BOX_LINES, getFortune, getMessages, OMIKUJI_TOTAL, OPENED_LINES, parseOmikujiNumber,
} from '@/utils/omikuji';
import { getSiteUrl } from '@/utils/site-url';

import type { JSX } from 'react';


/**
 * おみくじの棒が出ていないときの、箱の上の部分。棒が出ても高さが変わらないよう、行数を揃える。
 */
const CLOSED_LINES = [
  '',
  '',
  '  _______',
];

/**
 * 箱を振る時間（ms）。
 */
const SHAKE_DURATION = 900;


/**
 * 保存された、その日に引いたおみくじの番号を読み込む。
 */
function loadNumber(storageKey: string): number | null {
  try {
    return parseOmikujiNumber(localStorage.getItem(storageKey));
  } catch {
    return null; // ストレージを使用できない環境では、開くたびに引ける
  }
}


function saveNumber(storageKey: string, number: number): void {
  try {
    localStorage.setItem(storageKey, String(number));
  } catch {
    // ストレージを使用できない環境では保存しない
  }
}


/**
 * 結果を投稿する X（旧Twitter）の投稿画面の URL を返す。
 */
function getShareUrl(number: number): string {
  // 番号を付けた URL では、結果の画像がカードに表示される
  const url = new URL(`/?omikuji=${number}`, getSiteUrl() ?? globalThis.location.origin).href;
  const text = [
    `第${number}番 【${getFortune(number).name}】を引きました！`,
    '#CuTおみくじ',
    url,
  ].join('\n');
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
}


/**
 * 引いたおみくじの内容。
 */
function Slip({ number }: { number: number }): JSX.Element {
  const fortune = getFortune(number);

  return (
    <>
      <p>
        <span className="text-gray-400">{`第${number}番 `}</span>
        <span className="text-xl font-bold md:text-2xl" style={{ color: fortune.color }}>{fortune.name}</span>
      </p>
      <dl className="mt-2">
        {getMessages(number).map(({ label, message }) => (
          <div key={label} className="flex gap-[1ch]">
            <dt className="shrink-0 text-gray-400">{`${label}:`}</dt>
            <dd className="min-w-0 text-gray-100 wrap-anywhere">{message}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}


/**
 * 三が日限定の隠しコマンド（`./omikuji.sh`）の出力。
 *
 * 箱を押すとおみくじを引く。引けるのは1日1回で、その日の間は同じ結果を表示する。
 * 操作した後にだけ表示するため、サーバーでは描画されない。
 *
 * @returns おみくじの箱と結果の要素
 */
export default function Omikuji(): JSX.Element {
  const [storageKey] = useState(() => `terminal:omikuji:${formatDate(new Date())}`);
  const [number, setNumber] = useState(() => loadNumber(storageKey));
  const [isShaking, setIsShaking] = useState(false);
  const boxReference = useRef<HTMLPreElement>(null);
  const timeoutReference = useRef<ReturnType<typeof setTimeout>>(undefined);

  const isOpened = number !== null && !isShaking;

  useEffect(() => () => clearTimeout(timeoutReference.current), []);

  const draw = (): void => {
    if (number !== null) {
      return;
    }
    const drawn = Math.floor(Math.random() * OMIKUJI_TOTAL) + 1;
    saveNumber(storageKey, drawn);
    setNumber(drawn);

    if (globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    setIsShaking(true);
    boxReference.current?.animate(
      { rotate: ['0deg', '-8deg', '8deg', '-8deg', '8deg', '-5deg', '0deg'] },
      { duration: SHAKE_DURATION, easing: 'ease-in-out' },
    );
    timeoutReference.current = setTimeout(() => setIsShaking(false), SHAKE_DURATION);
  };

  return (
    <div className={`${FiraCode.className} flex items-start gap-[3ch] text-sm md:text-base`}>
      <button
        type="button"
        className={
          'shrink-0 cursor-pointer touch-manipulation select-none text-left leading-tight text-amber-300 '
          + 'aria-disabled:cursor-default'
        }
        onClick={draw}
        aria-label="おみくじを引く"
        aria-disabled={number !== null}
      >
        <pre ref={boxReference} className={FiraCode.className} aria-hidden>
          {[...(isOpened ? OPENED_LINES : CLOSED_LINES), ...BOX_LINES].join('\n')}
        </pre>
      </button>

      <div className="min-w-0 leading-normal">
        <div role="status">
          {isOpened && <Slip number={number} />}
        </div>
        {isOpened && (
          <a
            href={getShareUrl(number)}
            target="_blank"
            rel="noopener noreferrer"
            className={
              'mt-3 inline-block rounded-md border border-gray-600 px-3 py-1.5 text-gray-100 '
              + 'transition-colors duration-200 hover:border-emerald-400 hover:text-emerald-400'
            }
          >
            ツイートする
          </a>
        )}
      </div>
    </div>
  );
}
