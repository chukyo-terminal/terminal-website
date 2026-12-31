// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { ImageResponse } from 'next/og';

import {
  BOX_LINES, getFortune, getMessages, OMIKUJI_TOTAL, OPENED_LINES, parseOmikujiNumber,
} from '@/utils/omikuji';


// すべての番号の画像をビルド時に生成し、それ以外の番号は 404 とする
export const dynamic = 'force-static';
// eslint-disable-next-line unicorn/name-replacements -- Next.js の規約の名前
export const dynamicParams = false;


// eslint-disable-next-line unicorn/name-replacements -- Next.js の規約の名前
export function generateStaticParams(): { number: string }[] {
  return Array.from({ length: OMIKUJI_TOTAL }, (_, index) => ({ number: String(index + 1) }));
}


/**
 * フォントを読み込む。Noto Sans JP は、画像で使う文字だけを含む（文言を変えたときは作り直す）。
 */
async function loadFont(fileName: string): Promise<Buffer> {
  return readFile(path.join(process.cwd(), 'assets/fonts', fileName));
}


/**
 * おみくじの結果の画像を返す。
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<'/images/omikuji/[number]'>,
): Promise<Response> {
  const { number: value } = await params;
  const number = parseOmikujiNumber(value);
  if (number === null) {
    return new Response(null, { status: 404 });
  }
  const fortune = getFortune(number);
  const [firaCode, notoSans, notoSansBold] = await Promise.all([
    loadFont('FiraCode-Regular.ttf'),
    loadFont('NotoSansJP-Regular-subset.ttf'),
    loadFont('NotoSansJP-Bold-subset.ttf'),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          alignItems: 'center',
          padding: '0 60px 40px',
          gap: 70,
          backgroundColor: '#111827',
          color: '#f3f4f6',
          fontFamily: 'Noto Sans JP',
          fontSize: 36,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            color: '#fcd34d',
            fontFamily: 'Fira Code',
            fontSize: 38,
            lineHeight: 1.25,
          }}
        >
          {[...OPENED_LINES, ...BOX_LINES].map((line, index) => (
            <div key={index} style={{ display: 'flex', whiteSpace: 'pre' }}>{line}</div>
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 32, marginBottom: 16 }}>
            <div style={{ display: 'flex', color: '#9ca3af' }}>{`第${number}番`}</div>
            <div style={{ display: 'flex', color: fortune.color, fontSize: 96, fontWeight: 700 }}>{fortune.name}</div>
          </div>
          {getMessages(number).map(({ label, message }) => (
            <div key={label} style={{ display: 'flex', gap: 20, marginTop: 12 }}>
              <div style={{ display: 'flex', flexShrink: 0, color: '#9ca3af' }}>{`${label}:`}</div>
              <div style={{ display: 'flex' }}>{message}</div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', position: 'absolute', right: 50, bottom: 32, color: '#34d399', fontSize: 28 }}>
          中京大学プログラミングサークルTerminal (CuT)
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'Fira Code', data: firaCode, weight: 400, style: 'normal' },
        { name: 'Noto Sans JP', data: notoSans, weight: 400, style: 'normal' },
        { name: 'Noto Sans JP', data: notoSansBold, weight: 700, style: 'normal' },
      ],
      headers: { 'Cache-Control': 'public, max-age=86400' },
    },
  );
}
