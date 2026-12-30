// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useEffect, useRef } from 'react';

import { FiraCode } from '@/styles/font';

import type { JSX } from 'react';

import styles from './christmas.module.css';


/**
 * ツリーのアスキーアート。`o` は電飾として点滅する。
 */
const TREE_LINES = [
  '         *',
  '        /.\\',
  '       /o..\\',
  '       /..o\\',
  '      /.o..o\\',
  '      /...o.\\',
  '     /..o....\\',
  '    /o....o..o\\',
  '    ^^^^[_]^^^^',
];

const LIGHT_COLORS = ['text-red-400', 'text-amber-300', 'text-sky-300'];


/**
 * 1行を出力する間隔（ms）。
 */
const LINE_INTERVAL = 90;


const SNOW_CHARACTERS = ['*', '.', '+', '·'];

/**
 * 雪1粒あたりの画面の面積（px²）。
 */
const AREA_PER_FLAKE = 16_000;

type Flake = {
  character: string;
  x: number;
  y: number;
  size: number;
  speed: number;
  phase: number;
};


const createFlake = (width: number, height: number): Flake => {
  const depth = Math.random();
  return {
    character: SNOW_CHARACTERS[Math.floor(Math.random() * SNOW_CHARACTERS.length)],
    x: Math.random() * width,
    // 画面の上から降り始めるように、開始位置を画面外にばらつかせる
    y: -Math.random() * height,
    size: 10 + depth * 12,
    speed: 30 + depth * 50,
    phase: Math.random() * Math.PI * 2,
  };
};


/**
 * 文字の雪を画面全体に降らせる。視差効果を減らす設定の環境では何も描画しない。
 */
function Snow(): JSX.Element {
  const canvasReference = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasReference.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let previousTime: number | undefined;
    let frameId = 0;

    const resize = (): void => {
      const ratio = window.devicePixelRatio;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.scale(ratio, ratio);

      const count = Math.round(width * height / AREA_PER_FLAKE);
      flakes = Array.from({ length: count }, (_, index) => flakes[index] ?? createFlake(width, height));
    };

    const draw = (time: number): void => {
      // タブが非表示の間に経過した時間は進めない
      const elapsed = Math.min(time - (previousTime ?? time), 50) / 1000;
      previousTime = time;

      context.clearRect(0, 0, width, height);
      context.fillStyle = 'rgb(243 244 246 / 0.45)';
      for (const flake of flakes) {
        flake.y += flake.speed * elapsed;
        if (flake.y > height + flake.size) {
          flake.y = -flake.size;
        }
        context.font = `${flake.size}px ${FiraCode.style.fontFamily}`;
        context.fillText(flake.character, flake.x + Math.sin(time / 1500 + flake.phase) * 12, flake.y);
      }
      frameId = requestAnimationFrame(draw);
    };

    resize();
    frameId = requestAnimationFrame(draw);
    // ウィンドウの大きさに合わせるため、要素ではなくウィンドウの resize を監視する
    // eslint-disable-next-line unicorn/prefer-observer-apis
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasReference} className="pointer-events-none fixed inset-0 -z-10 h-full w-full" aria-hidden />;
}


/**
 * ツリーの1行を、電飾と星に色を付けて表示する。
 */
function TreeLine({ line, row }: { line: string; row: number }): JSX.Element {
  return (
    <span className={`${styles.line} block`} style={{ animationDelay: `${row * LINE_INTERVAL}ms` }}>
      {[...line].map((character, column) => {
        if (character === '*') {
          return <span key={column} className="text-amber-300">*</span>;
        }
        if (character === 'o') {
          const seed = row + column;
          return (
            <span
              key={column}
              className={`${styles.light} ${LIGHT_COLORS[seed % LIGHT_COLORS.length]}`}
              style={{ animationDelay: `${seed % 4 * -0.4}s` }}
            >
              o
            </span>
          );
        }
        return character;
      })}
    </span>
  );
}


/**
 * クリスマス限定の隠しコマンド（`./xmas.sh`）の出力。
 *
 * @returns ツリーと雪の要素
 */
export default function Christmas(): JSX.Element {
  return (
    <div className={`${FiraCode.className} text-sm md:text-base`}>
      <Snow />
      <pre className={`${FiraCode.className} leading-tight text-emerald-400`} role="img" aria-label="クリスマスツリー">
        {TREE_LINES.map((line, row) => <TreeLine key={row} line={line} row={row} />)}
      </pre>
      <p
        className={`${styles.line} mt-4 text-gray-100`}
        style={{ animationDelay: `${TREE_LINES.length * LINE_INTERVAL}ms` }}
        lang="en"
      >
        Merry Christmas, guest!
      </p>
    </div>
  );
}
