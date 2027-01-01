// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

/**
 * ユーザー名を公開するサービス。値は、CluVela の外部アカウントのプロバイダーのIDと同じ。
 */
export type SocialService = 'twitter' | 'github';


/**
 * 会員が CluVela で連携したアカウントのユーザー名（連携していない場合は `null`）。
 */
export type SocialUsernames = {
  /** Twitter のユーザー名（`@` を除く） */
  twitterUsername: string | null;
  /** GitHub のユーザー名 */
  githubUsername: string | null;
};


/**
 * ユーザー名の形式。URL や告知の文章にそのまま埋め込むため、この形式のものだけを使う。
 */
const USERNAME_PATTERNS: Record<SocialService, RegExp> = {
  twitter: /^\w{1,15}$/,
  // 企業が管理するアカウントのユーザー名には `_` が含まれる
  github: /^[a-z\d][\w-]{0,38}$/i,
};


/**
 * LDAP の `cutExternalAccount` の値から、サービスのユーザー名を取り出す。
 *
 * 値は CluVela が書き込む `<プロバイダーのID>:<外部ID> <JSON>` の形式で、Twitter と GitHub では JSON の `displayName` がユーザー名になる。
 *
 * @param values - 属性の値
 * @param service - サービス
 * @returns ユーザー名。連携していない場合や、形式が正しくない場合は `null`
 */
export function findSocialUsername(values: string[], service: SocialService): string | null {
  for (const value of values) {
    const separatorIndex = value.indexOf(' ');
    if (separatorIndex === -1 || !value.startsWith(`${service}:`)) {
      continue;
    }
    try {
      const account: unknown = JSON.parse(value.slice(separatorIndex + 1));
      const username = (account as { displayName?: unknown } | null)?.displayName;
      if (typeof username === 'string' && USERNAME_PATTERNS[service].test(username)) {
        return username;
      }
    } catch {
      // 形式が正しくない値は無視する
    }
  }
  return null;
}


/**
 * LDAP の `cutExternalAccount` の値から、Discord のユーザーID を取り出す。
 *
 * @param values - 属性の値（形式は {@link findSocialUsername} を参照）
 * @returns ユーザーID。連携していない場合や、形式が正しくない場合は `null`
 */
export function findDiscordUserId(values: string[]): string | null {
  for (const value of values) {
    const userId = /^discord:(\d{17,20}) /.exec(value)?.[1];
    if (userId) {
      return userId;
    }
  }
  return null;
}


/**
 * 公開ページに表示する、アカウントへのリンク。
 */
export type SocialLink = {
  service: SocialService;
  label: string;
  url: string;
};


/**
 * 連携したアカウントへのリンクを生成する。
 *
 * @param usernames - ユーザー名
 * @returns リンク（連携していないサービスは含まない）
 */
export function toSocialLinks({ twitterUsername, githubUsername }: SocialUsernames): SocialLink[] {
  const links: SocialLink[] = [];
  if (twitterUsername) {
    links.push({ service: 'twitter', label: `Twitter (@${twitterUsername})`, url: `https://x.com/${twitterUsername}` });
  }
  if (githubUsername) {
    links.push({ service: 'github', label: `GitHub (${githubUsername})`, url: `https://github.com/${githubUsername}` });
  }
  return links;
}
