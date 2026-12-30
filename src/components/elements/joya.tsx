// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { FiraCode } from '@/styles/font';
import { playBell } from '@/utils/bell-sound';
import { getNewYear } from '@/utils/date';

import type { JSX } from 'react';


const BELL_LINES = [
  '      _n_',
  '    .\'   \'.',
  '   /_______\\',
  '   | o o o |',
  '   | o o o |',
  '   |___|___|',
  '   |   O   |',
  '   |---|---|',
];


/**
 * 鐘の下の土台。鐘を撞いても動かない。
 */
const BASE_LINES = [
  '   _________',
  '  /_________\\',
];


/**
 * 撞木のアスキーアート。撞座（`O`）と同じ行に表示する。
 */
const STRIKER = '=======';

const STRIKER_ROW = 6;


/**
 * 鐘を撞く回数。最後の1回は、年が明けてから撞く。
 */
const TOTAL = 108;


/**
 * 鐘を撞くたびに消える煩悩。108回に満たない分は繰り返す。
 */
const BONNOU = [
  '締切前日に着手',
  'git push --force',
  '「手元では動く」',
  'TODO: 後で直す',
  'エラー文を読まない',
  'PermitRootLogin yes',
  'AI生成コードをノーレビューでマージ',
  '変数名 tmp2',
  'テストは後で書く',
  'any で握りつぶす',
  'console.logの消し忘れ',
  'テスト環境に本番データを投入',
  'git add .',
  'git commit -m "fix"',
  '金曜夜のデプロイ',
  'DNSの浸透をお待ちください',
  'ドキュメントを読まない',
  '開きっぱなしのタブ',
  'パスワードは「p@ssw0rd」',
  'エディタの設定だけで一日',
  '使わないドメイン名の登録',
  'シングルクォートかダブルクォートかの争い',
  'サーバーのアップデートを放置',
  '作りかけのリポジトリ',
  'node_modulesの肥大化',
  '一度も開かない教科書',
  'sudoで解決',
  'chmod 777',
  '警告の無視',
  'DNSレコードを抜かずにサーバーを解約',
  'コピペで動いたので放置',
  'タブかスペースかの争い',
  '1限の寝坊',
  '課題は全部AIに',
  '深夜のカップ麺',
  '.gitignoreに書き忘れた.env',
  '積読の技術書',
  '命の砂時計を無駄遣い',
  '車輪の再発明',
  '早すぎる最適化',
  'コメントアウトで保存',
  '過度な拡張性',
  '再起動で直ったことにする',
  '「AIが書いたので分かりません」',
  '【最終版】計画書_final_v2_編集中_提出用.docx',
  'マージコンフリクトを全部Accept Current',
  'mainブランチで直接作業',
  '秘密鍵をGitHubにpush',
  '依存パッケージのバージョンを放置',
  '課題の提出先を間違える',
  'README.mdが初期テンプレートのまま',
  'バージョン番号 0.0.1 のまま',
  '担当者不在の属人化システム',
  'リリースノートは空欄',
  '設定ファイルが秘伝のタレ',
  '動かないCIを放置',
  '巨大な一括コミット',
  '意味のないリファクタリング',
  'バックアップの復元テストをしない',
  '監視アラートをミュート',
  'RAIDをバックアップだと思っている',
  'ログローテーションの設定忘れ',
  '証明書の有効期限切れ',
  'iptablesの設定を忘れて再起動',
  'ファイアウォール全開放',
  'パスワードの使い回し',
  '本番環境で直接デバッグ',
  '障害対応は気合いと根性',
  'インデックスを貼りすぎる',
  'IPv6を無効化して解決',
  'DNSキャッシュを疑い続ける',
  'NTP未設定のサーバー',
  '出席登録だけして退室',
  'SELinuxはdisabledで解決',
  'ディスク使用率99%',
  '監視対象に監視サーバーを含めない',
  'バックアップ先が同じディスク',
  'サーバーのホスト名がlocalhost',
  'Dockerコンテナを全部rootで実行',
  'latestタグで本番運用',
  '多要素認証を面倒くさがる',
  '秘密情報をソースコードに直書き',
  '脆弱性スキャンの結果を見ない',
  '退職者のアカウントを放置',
  '不要な管理者権限',
  '秘密鍵をプレミア公開',
  'CVEを見て満足する',
  '依存関係の脆弱性を放置',
  'セキュリティポリシーは読まない',
  '全員に管理者権限を付与',
  '初期パスワードを変更しない',
  'SELECT * で全部取得',
  '外部キー制約を付けない',
  '本番DBで直接UPDATE',
  'トランザクションを忘れる',
  '設定変更前のバックアップを取らない',
  'NULLと空文字列の混同',
  'N+1問題に気付かない',
  '正規化を知らないまま設計',
  'データベースのバックアップを忘れる',
  'レポート提出5分前にファイルが消える',
  '講義資料をダウンロードして満足',
  '仕様が決まらないまま実装開始',
  '「ちょっとだけ」の仕様変更',
  '引き継ぎ資料は口頭のみ',
  '誰も使わない機能の実装',
  '技術選定だけで一週間',
  '来年から本気出す',
];


const getStorageKey = (newYear: Date): string => `terminal:joya:${newYear.getTime()}`;


/**
 * 保存された、鐘を撞いた回数を読み込む。
 */
function loadCount(newYear: Date): number {
  try {
    const count = Number(localStorage.getItem(getStorageKey(newYear)));
    return Number.isSafeInteger(count) ? Math.min(Math.max(count, 0), TOTAL) : 0;
  } catch {
    return 0; // ストレージを使用できない環境では、毎回最初から数える
  }
}


function saveCount(newYear: Date, count: number): void {
  try {
    localStorage.setItem(getStorageKey(newYear), String(count));
  } catch {
    // ストレージを使用できない環境では保存しない
  }
}


/**
 * 残り時間を `HH:MM:SS` の形式でフォーマットする。
 */
function formatRemaining(milliseconds: number): string {
  const seconds = Math.ceil(milliseconds / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
}


/**
 * 年越し限定の隠しコマンド（`./joya.sh`）の出力。
 *
 * 鐘を撞くたびに煩悩が1つ消える。107回で年明けを待ち、108回目は年が明けてから撞ける。
 * 操作した後にだけ表示するため、サーバーでは描画されない。
 *
 * @returns 鐘とログの要素
 */
export default function Joya(): JSX.Element {
  const [newYear] = useState(() => getNewYear(new Date()));
  const [count, setCount] = useState(() => loadCount(newYear));
  const [now, setNow] = useState(() => Date.now());
  const bellReference = useRef<HTMLPreElement>(null);
  const strikerReference = useRef<HTMLPreElement>(null);
  const logReference = useRef<HTMLDivElement>(null);
  const audioReference = useRef<AudioContext>(undefined);
  const stopReference = useRef<() => void>(undefined);

  const isLast = count === TOTAL - 1;
  const isWaiting = isLast && now < newYear.getTime();

  useEffect(() => () => {
    void audioReference.current?.close();
    audioReference.current = undefined;
    stopReference.current = undefined;
  }, []);

  useEffect(() => {
    if (!isWaiting) {
      return;
    }
    const intervalId = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(intervalId);
  }, [isWaiting]);

  // 遡って表示しているときも、鐘を撞いたら最新の行に戻す
  useLayoutEffect(() => {
    const log = logReference.current;
    if (log) {
      log.scrollTop = log.scrollHeight;
    }
  }, [count]);

  const ring = (): void => {
    audioReference.current ??= new AudioContext();
    void audioReference.current.resume();
    // 連打しても音が割れないよう、前の余韻を止める
    stopReference.current?.();
    stopReference.current = playBell(audioReference.current);

    if (globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    bellReference.current?.animate(
      { rotate: ['0deg', '-3deg', '2deg', '-1deg', '0deg'] },
      { duration: 1200, easing: 'ease-out' },
    );
    strikerReference.current?.animate(
      { translate: ['-1.5ch', '1.5ch', '0'] },
      { duration: 700, easing: 'ease-out' },
    );
  };

  const toll = (): void => {
    const currentTime = Date.now();
    setNow(currentTime);
    if (isLast && currentTime < newYear.getTime()) {
      return;
    }
    ring();
    if (count < TOTAL) {
      saveCount(newYear, count + 1);
      setCount(count + 1);
    }
  };

  const lines = Array.from({ length: count }, (_, index) => index + 1);

  return (
    <div className={`${FiraCode.className} text-sm md:text-base`}>
      <button
        type="button"
        className="flex cursor-pointer touch-manipulation select-none text-left leading-tight aria-disabled:cursor-wait"
        onClick={toll}
        aria-label="鐘を撞く"
        aria-disabled={isWaiting}
      >
        <div className="text-amber-300" aria-hidden>
          <pre ref={bellReference} className={`${FiraCode.className} origin-top`}>{BELL_LINES.join('\n')}</pre>
          <pre className={FiraCode.className}>{BASE_LINES.join('\n')}</pre>
        </div>
        <pre ref={strikerReference} className={`${FiraCode.className} ml-[3ch] text-gray-400`} aria-hidden>
          {'\n'.repeat(STRIKER_ROW) + STRIKER}
        </pre>
      </button>

      {/* 行が増えても下の要素が動かないよう、最大の行数の高さを確保する */}
      <div className="mt-4 min-h-[9em] leading-normal text-gray-400" role="log">
        {/* 5行分を表示し、それより前の行はスクロールで遡れるようにする */}
        <div ref={logReference} className="max-h-[7.5em] max-w-[36em] overflow-y-auto overscroll-contain scrollbar-none" tabIndex={0}>
          {count === 0 && <p className="whitespace-pre">{`[  0/${TOTAL}]`}</p>}
          {lines.map((line) => (
            <p key={line} className="flex whitespace-pre">
              <span>{`[${String(line).padStart(3)}/${TOTAL}] `}</span>
              <span className="text-emerald-400">{'killed: '}</span>
              {/* 画面が狭い場合は、文言の先頭に揃えて折り返す */}
              <span className="min-w-0 whitespace-normal wrap-anywhere">{BONNOU[(line - 1) % BONNOU.length]}</span>
            </p>
          ))}
        </div>
        {isWaiting && (
          <p className="text-gray-100" aria-live="off">
            {`waiting for 00:00:00 JST... ${formatRemaining(newYear.getTime() - now)}`}
          </p>
        )}
        {count === TOTAL && (
          <p className="text-gray-100" lang="en">0 bonnou remaining. Happy New Year, guest!</p>
        )}
      </div>
    </div>
  );
}
