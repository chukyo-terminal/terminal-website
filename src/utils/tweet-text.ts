// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

/**
 * 投稿の最大文字数（{@link getTweetLength} の数え方による）。
 */
export const TWEET_MAX_LENGTH = 280;


/**
 * URL の文字数（長さにかかわらず、Twitter が短縮した URL の長さで数える）。
 */
const URL_LENGTH = 23;


/**
 * 説明を載せる最小の文字数。これより短くしか載せられない場合は、説明を省略する。
 */
const MIN_DESCRIPTION_LENGTH = 20;


/**
 * 執筆者の名前の最大文字数。
 */
const AUTHOR_NAME_MAX_LENGTH = 50;


/**
 * 省略したことを示す記号。
 */
const ELLIPSIS = '…';


/**
 * Twitter がリンクに変換する可能性がある文字列。`https://` のないドメイン名も変換されるため、対象に含める。
 */
const URL_PATTERN = /(?:https?:\/\/)?[a-z\d-]+(?:\.[a-z\d-]+)*\.[a-z]{2,}[!-~]*/gi;


/**
 * 1文字と数える文字（ラテン文字や一般的な記号など）のコードポイントの範囲。これ以外（日本語や絵文字など）は2文字と数える。
 */
const SINGLE_LENGTH_RANGES = [[0, 0x10_FF], [0x20_00, 0x20_0D], [0x20_10, 0x20_1F], [0x20_32, 0x20_37]];


const segmenter = new Intl.Segmenter('ja', { granularity: 'grapheme' });


/**
 * Twitter での投稿の文字数を返す。
 *
 * 複数のコードポイントを組み合わせた絵文字は、Twitter では2文字と数えるが、ここではその分だけ多く数える。
 *
 * @param text - 本文
 * @returns 文字数
 *
 * @see https://docs.x.com/fundamentals/counting-characters
 */
export function getTweetLength(text: string): number {
  const normalized = text.normalize('NFC');
  const urlCount = normalized.match(URL_PATTERN)?.length ?? 0;
  let length = urlCount * URL_LENGTH;
  for (const character of normalized.replaceAll(URL_PATTERN, '')) {
    const codePoint = character.codePointAt(0)!;
    length += SINGLE_LENGTH_RANGES.some(([start, end]) => start <= codePoint && codePoint <= end) ? 1 : 2;
  }
  return length;
}


/**
 * 文字列を、Twitter での文字数が上限に収まるように省略する。
 *
 * @param text - 文字列
 * @param maxLength - 最大文字数
 * @returns 省略した文字列（収まっている場合はそのまま）
 */
function truncate(text: string, maxLength: number): string {
  // 1文字は1以上と数えるため、上限より後ろの文字は載らない（長い文字列で時間がかからないよう、先に取り除く）
  const characters = Array.from(segmenter.segment(text), ({ segment }) => segment).slice(0, TWEET_MAX_LENGTH + 1);
  if (getTweetLength(characters.join('')) <= maxLength) {
    return characters.join('');
  }
  while (characters.length > 0 && getTweetLength(characters.join('') + ELLIPSIS) > maxLength) {
    characters.pop();
  }
  return characters.join('').trimEnd() + ELLIPSIS;
}


/**
 * 執筆者を示す行を生成する。
 *
 * @param author - 執筆者の名前と、Twitter のユーザー名（連携していない場合は `null`）
 * @returns 執筆者を示す行
 */
export function toTweetByline({ name, twitterUsername }: { name: string; twitterUsername: string | null }): string {
  return `by ${twitterUsername ? `@${twitterUsername}` : truncate(name, AUTHOR_NAME_MAX_LENGTH)}`;
}


/**
 * 記事の公開を告知する投稿の本文を生成する。
 *
 * 文字数の上限を超える場合は、説明、タイトルの順に省略する。
 *
 * @param post - 記事のタイトル・説明・執筆者を示す行・公開ページの URL
 * @returns 投稿の本文
 */
export function composePostTweet({ title, description, byline, url }: {
  title: string;
  description: string | null;
  byline: string;
  url: string;
}): string {
  const compose = (shownTitle: string, shownDescription: string | null): string => (
    ['【記事公開】', `「${shownTitle}」`, shownDescription, byline, url].filter(Boolean).join('\n')
  );

  // 説明の後の改行も数える
  const descriptionSpace = TWEET_MAX_LENGTH - getTweetLength(compose(title, null)) - 1;
  if (description && descriptionSpace >= MIN_DESCRIPTION_LENGTH) {
    return compose(title, truncate(description, descriptionSpace));
  }
  return compose(truncate(title, TWEET_MAX_LENGTH - getTweetLength(compose('', null))), null);
}
