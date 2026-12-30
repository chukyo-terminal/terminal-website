// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useEffect, useRef, useState } from 'react';

import { FiraCode } from '@/styles/font';
import { formatDate } from '@/utils/date';

import type { JSX } from 'react';


/**
 * おみくじの棒が出ていないときの、箱の上の部分。棒が出ても高さが変わらないよう、行数を揃える。
 */
const CLOSED_LINES = [
  '',
  '',
  '  _______',
];

const OPENED_LINES = [
  '     _',
  '    | |',
  '  __|_|__',
];

const BOX_LINES = [
  ' /_______\\',
  ' |       |',
  ' |   K   |',
  ' |   U   |',
  ' |   J   |',
  ' |   I   |',
  ' |_______|',
];

/**
 * 箱を振る時間（ms）。
 */
const SHAKE_DURATION = 900;


/**
 * おみくじの番号の数。番号によって運勢と文言が決まる。
 */
const TOTAL = 100;


type Tier = 'good' | 'normal' | 'bad';


/**
 * 運勢と、それぞれの本数（合計で `TOTAL` 本）。
 */
const FORTUNES: readonly { name: string; count: number; tier: Tier; className: string }[] = [
  { name: '大吉', count: 17, tier: 'good', className: 'text-amber-300' },
  { name: '中吉', count: 18, tier: 'good', className: 'text-emerald-400' },
  { name: '小吉', count: 18, tier: 'normal', className: 'text-emerald-400' },
  { name: '吉', count: 20, tier: 'normal', className: 'text-emerald-400' },
  { name: '末吉', count: 14, tier: 'normal', className: 'text-sky-300' },
  { name: '凶', count: 10, tier: 'bad', className: 'text-red-400' },
  { name: '大凶', count: 3, tier: 'bad', className: 'text-red-400' },
];


/**
 * 運勢の項目。文言はそれぞれ3つとする。
 */
const ITEMS: readonly { label: string; messages: Record<Tier, readonly [string, string, string]> }[] = [
  {
    label: '開発',
    messages: {
      good: ['一発でビルドが通る', '書いたコードより消したコードが多い', '半年後の自分にも読める'],
      normal: ['小さくコミットすれば吉', 'エラー文を最後まで読めば吉', '名前付けに時間をかけよ'],
      bad: ['原因は全角スペース', '直すと別の場所が壊れる', '保存し忘れたファイルを疑え'],
    },
  },
  {
    label: '学業',
    messages: {
      good: ['締切の3日前に終わる', '単位、すべて来る', '1限に間に合う'],
      normal: ['早めに着手すれば吉', '過去の自分のノートに救われる', '提出ボタンを押したか確かめよ'],
      bad: ['締切は昨日', '単位、404 Not Found', '目覚ましがミュート'],
    },
  },
  {
    label: '失物',
    messages: {
      good: ['git reflogにあり', 'Ctrl+Zで戻る', 'バックアップから出る'],
      normal: ['ダウンロードフォルダにあり', '別のブランチにあり', '開きっぱなしのタブにあり'],
      bad: ['rm -rfの彼方', '/tmpにあり、再起動済み', 'stashしたまま忘れる'],
    },
  },
  {
    label: '待人',
    messages: {
      good: ['200 OK', 'すぐにレビューが来る', '良き仲間とマージする'],
      normal: ['202 Accepted', '遅れて来る。非同期で待て', '301 別の場所で会う'],
      bad: ['408 Request Timeout', '既読のみ', 'awaitを忘れて来ず'],
    },
  },
];


/**
 * 番号に対応する運勢を返す。
 */
function getFortune(number: number): typeof FORTUNES[number] {
  // 番号の近いおみくじが同じ運勢に偏らないよう、並びを散らす（37は100と互いに素のため重複しない）
  let rest = number * 37 % TOTAL;
  for (const fortune of FORTUNES) {
    if (rest < fortune.count) {
      return fortune;
    }
    rest -= fortune.count;
  }
  return FORTUNES[0];
}


/**
 * 保存された、その日に引いたおみくじの番号を読み込む。
 */
function loadNumber(storageKey: string): number | null {
  try {
    const number = Number(localStorage.getItem(storageKey));
    return Number.isSafeInteger(number) && number >= 1 && number <= TOTAL ? number : null;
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
 * 引いたおみくじの内容。
 */
function Slip({ number }: { number: number }): JSX.Element {
  const fortune = getFortune(number);

  return (
    <>
      <p>
        <span className="text-gray-400">{`第${number}番 `}</span>
        <span className={`${fortune.className} text-xl font-bold md:text-2xl`}>{fortune.name}</span>
      </p>
      <dl className="mt-2">
        {ITEMS.map(({ label, messages }, row) => (
          <div key={label} className="flex gap-[1ch]">
            <dt className="shrink-0 text-gray-400">{`${label}:`}</dt>
            <dd className="min-w-0 text-gray-100 wrap-anywhere">
              {messages[fortune.tier][Math.floor(number / 3 ** row) % 3]}
            </dd>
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
    const drawn = Math.floor(Math.random() * TOTAL) + 1;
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

      <div className="min-w-0 leading-normal" role="status">
        {isOpened && <Slip number={number} />}
      </div>
    </div>
  );
}
