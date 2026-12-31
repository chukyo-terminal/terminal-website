// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

/**
 * おみくじの棒が出ているときの、箱の上の部分。
 */
export const OPENED_LINES = [
  '     _',
  '    | |',
  '  __|_|__',
];

/**
 * 箱の下の部分。
 */
export const BOX_LINES = [
  ' /_______\\',
  ' |       |',
  ' |   K   |',
  ' |   U   |',
  ' |   J   |',
  ' |   I   |',
  ' |_______|',
];


/**
 * おみくじの番号の数。番号によって運勢と文言が決まる。
 */
export const OMIKUJI_TOTAL = 100;


type Tier = 'good' | 'normal' | 'bad';


/**
 * 運勢と、それぞれの本数（合計で `OMIKUJI_TOTAL` 本）。`color` は、画面と画像の両方で使う。
 */
const FORTUNES: readonly { name: string; count: number; tier: Tier; color: string }[] = [
  { name: '大吉', count: 17, tier: 'good', color: '#fcd34d' },
  { name: '中吉', count: 18, tier: 'good', color: '#34d399' },
  { name: '小吉', count: 18, tier: 'normal', color: '#34d399' },
  { name: '吉', count: 20, tier: 'normal', color: '#34d399' },
  { name: '末吉', count: 14, tier: 'normal', color: '#7dd3fc' },
  { name: '凶', count: 10, tier: 'bad', color: '#f87171' },
  { name: '大凶', count: 3, tier: 'bad', color: '#f87171' },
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
 * おみくじの番号を読み取る。
 *
 * @param value - 文字列
 * @returns 番号。形式や範囲が正しくない場合は `null`
 */
export function parseOmikujiNumber(value: unknown): number | null {
  if (typeof value !== 'string' || !/^[1-9]\d{0,2}$/.test(value)) {
    return null;
  }
  const number = Number(value);
  return number <= OMIKUJI_TOTAL ? number : null;
}


/**
 * 番号に対応する運勢を返す。
 */
export function getFortune(number: number): typeof FORTUNES[number] {
  // 番号の近いおみくじが同じ運勢に偏らないよう、並びを散らす（37は100と互いに素のため重複しない）
  let rest = number * 37 % OMIKUJI_TOTAL;
  for (const fortune of FORTUNES) {
    if (rest < fortune.count) {
      return fortune;
    }
    rest -= fortune.count;
  }
  return FORTUNES[0];
}


/**
 * 番号に対応する、項目ごとの文言を返す。
 */
export function getMessages(number: number): { label: string; message: string }[] {
  const { tier } = getFortune(number);
  return ITEMS.map(({ label, messages }, row) => ({
    label,
    message: messages[tier][Math.floor(number / 3 ** row) % 3],
  }));
}
