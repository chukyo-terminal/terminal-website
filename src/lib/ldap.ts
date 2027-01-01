// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

import { readFile } from 'node:fs/promises';

import { Client } from 'ldapts';

import { normalizeCuId } from '@/utils/cu-id';
import { findDiscordUserId, findSocialUsername } from '@/utils/social-account';

import type { Entry } from 'ldapts';
import type { SocialUsernames } from '@/utils/social-account';


/**
 * LDAP の既定の基点。
 */
const DEFAULT_BASE_DN = 'dc=cut,dc=gr,dc=jp';


/**
 * 学籍番号を含む `schacPersonalUniqueCode` の接頭辞（`<接頭辞><大学のドメイン>:<学籍番号>`）。
 */
const STUDENT_ID_PREFIX = 'urn:schac:personalUniqueCode:jp:studentId:';


/**
 * `users` テーブルに保存できるメールアドレスの形式（`valid_email` 制約と同じ条件）と長さ。
 */
const EMAIL_PATTERN = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
const EMAIL_MAX_LENGTH = 254;


/**
 * 接続と応答を待つ時間（ms）。
 */
const CONNECT_TIMEOUT = 5000;
const RESPONSE_TIMEOUT = 10_000;


/**
 * 会員のエントリから読み取る属性。
 */
const MEMBER_ATTRIBUTES = [
  'uid', 'cn', 'cn;lang-ja', 'mail', 'schacPersonalUniqueCode', 'cutMembershipStatus', 'cutExternalAccount',
];


/**
 * 組織（部署・役職・グループ）のエントリから読み取る属性。
 */
const ORGANIZATION_ATTRIBUTES = [
  'objectClass', 'ou', 'ou;lang-ja', 'cn', 'cn;lang-ja', 'roleOccupant', 'deputyOfRole', 'superiorRole', 'member',
];


/**
 * LDAP の会員。
 */
export type LdapMember = SocialUsernames & {
  /** 会員ID（`uid`） */
  memberId: string;
  /** CU_ID（学籍番号が登録されていない場合や、形式が正しくない場合は `null`） */
  cuId: string | null;
  /** 氏名（日本語の氏名がない場合は、言語の指定がない氏名。どちらもない場合は `null`） */
  name: string | null;
  /** メールアドレス（複数ある場合は、保存できる形式の最初のもの） */
  email: string | null;
  /** 在籍状況（`cutMembershipStatus`。小文字） */
  membershipStatus: string | null;
  /** 連携した Discord のアカウントのユーザーID（連携していない場合は `null`） */
  discordUserId: string | null;
};


/**
 * LDAP の組織（`ou=organization` 以下）のエントリ。DN は基点からの相対 DN で、`normalizeDn` で揃えたもの。
 */
export type LdapOrganizationEntry = {
  dn: string;
  /** エントリの種類（部署・役職・グループ） */
  type: 'department' | 'role' | 'group';
  /** 名前（日本語の名前がない場合は、言語の指定がない名前） */
  name: string;
  /** 役職の在任者の会員ID */
  occupantIds: string[];
  /** 代理元の役職の DN */
  deputyOf: string[];
  /** 上位の役職の DN */
  superiors: string[];
  /** グループのメンバーのうち、会員の会員ID */
  memberIds: string[];
  /** グループのメンバーのうち、会員以外（役職など）の DN */
  memberDns: string[];
};


/**
 * LDAP の接続設定。
 */
type LdapConfig = {
  url: string;
  baseDn: string;
  bindDn: string;
  password: string;
  caFile: string | null;
};


/**
 * LDAP の接続設定を環境変数から読み取る。
 *
 * - `LDAP_URL`: 接続先（例: `ldaps://ldap.example.jp:636`）
 * - `LDAP_USERNAME`・`LDAP_PASSWORD`: 会員を検索するサービスアカウントの DN とパスワード
 * - `LDAP_CA_FILE`: サーバーの証明書を検証する認証局の証明書のファイル（省略した場合は Node.js の既定の認証局）
 * - `LDAP_BASE`: 基点（省略した場合は `dc=cut,dc=gr,dc=jp`）
 *
 * @returns 接続設定。必要な値が設定されていない場合は `null`
 */
function getLdapConfig(): LdapConfig | null {
  const url = process.env.LDAP_URL?.trim();
  const bindDn = process.env.LDAP_USERNAME?.trim();
  const password = process.env.LDAP_PASSWORD;
  if (!url || !bindDn || !password) {
    return null;
  }
  return {
    url,
    baseDn: process.env.LDAP_BASE?.trim() || DEFAULT_BASE_DN,
    bindDn,
    password,
    caFile: process.env.LDAP_CA_FILE?.trim() || null,
  };
}


/**
 * LDAP の接続設定がされているかどうかを返す。
 *
 * @returns 設定されている場合は `true`
 */
export function isLdapConfigured(): boolean {
  return getLdapConfig() !== null;
}


/**
 * LDAP の検索フィルターに埋め込む値をエスケープする（RFC 4515）。
 *
 * @param value - 埋め込む値
 * @returns エスケープした値
 */
function escapeFilterValue(value: string): string {
  return value.replaceAll(/[\\*()\0]/g, (c) => `\\${c.codePointAt(0)!.toString(16).padStart(2, '0')}`);
}


/**
 * エントリの属性の値を、空でない文字列の配列として返す。
 *
 * @param entry - LDAP のエントリ
 * @param attribute - 属性の名前
 * @returns 属性の値（値がない場合は空の配列）
 */
function getValues(entry: Entry, attribute: string): string[] {
  return [entry[attribute] ?? []].flat().map((value) => value.toString().trim()).filter((value) => value !== '');
}


/**
 * 会員のエントリを会員の情報に変換する。
 *
 * @param entry - LDAP のエントリ
 * @returns 会員の情報。会員IDがない場合は `null`
 */
function toMember(entry: Entry): LdapMember | null {
  const memberId = getValues(entry, 'uid').at(0);
  if (!memberId) {
    return null;
  }
  const studentId = getValues(entry, 'schacPersonalUniqueCode')
    .find((code) => code.toLowerCase().startsWith(STUDENT_ID_PREFIX.toLowerCase()))
    ?.split(':').at(-1);
  const externalAccounts = getValues(entry, 'cutExternalAccount');
  return {
    memberId,
    cuId: studentId ? normalizeCuId(studentId) : null,
    name: getValues(entry, 'cn;lang-ja').at(0) ?? getValues(entry, 'cn').at(0) ?? null,
    email: getValues(entry, 'mail')
      .find((email) => email.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(email)) ?? null,
    membershipStatus: getValues(entry, 'cutMembershipStatus').at(0)?.toLowerCase() ?? null,
    discordUserId: findDiscordUserId(externalAccounts),
    twitterUsername: findSocialUsername(externalAccounts, 'twitter'),
    githubUsername: findSocialUsername(externalAccounts, 'github'),
  };
}


/**
 * サービスアカウントで LDAP に接続し、処理を行う。
 *
 * @param operation - 接続を使う処理。基点の DN を受け取る
 * @returns 処理の結果
 * @throws LDAP の接続設定がされていない場合や、接続に失敗した場合
 */
async function withClient<T>(operation: (client: Client, baseDn: string) => Promise<T>): Promise<T> {
  const config = getLdapConfig();
  if (!config) {
    throw new Error('LDAP is not configured. Set LDAP_URL, LDAP_USERNAME and LDAP_PASSWORD.');
  }
  const client = new Client({
    url: config.url,
    connectTimeout: CONNECT_TIMEOUT,
    timeout: RESPONSE_TIMEOUT,
    ...(config.caFile && { tlsOptions: { ca: await readFile(config.caFile) } }),
  });
  try {
    await client.bind(config.bindDn, config.password);
    return await operation(client, config.baseDn);
  } finally {
    await client.unbind().catch(() => {});
  }
}


/**
 * 会員を LDAP で検索する。
 *
 * @param condition - 会員を絞り込む検索フィルター（省略した場合はすべての会員）
 * @returns 見つかった会員
 * @throws LDAP の接続設定がされていない場合や、検索に失敗した場合
 */
async function searchMembers(condition = ''): Promise<LdapMember[]> {
  return await withClient(async (client, baseDn) => {
    const { searchEntries } = await client.search(`ou=people,${baseDn}`, {
      scope: 'one',
      filter: `(&(objectClass=inetOrgPerson)${condition})`,
      attributes: MEMBER_ATTRIBUTES,
      paged: true,
    });
    return searchEntries.map((entry) => toMember(entry)).filter((member) => member !== null);
  });
}


/**
 * すべての会員を取得する（退会・除名した会員を含む）。
 *
 * @returns 会員
 * @throws LDAP から取得できない場合
 */
export async function fetchMembers(): Promise<LdapMember[]> {
  return await searchMembers();
}


/**
 * Kerberos の principal から会員を探す。
 *
 * principal の名前は会員IDとは限らない（学籍番号の別名がある）ため、KDC と同じ属性で照合する。
 *
 * @param principal - レルムを含む principal（例: `14@CUT.GR.JP`）
 * @returns 会員。見つからない場合は `null`
 * @throws LDAP から取得できない場合や、複数の会員が見つかった場合
 */
export async function findMemberByPrincipal(principal: string): Promise<LdapMember | null> {
  const members = await searchMembers(`(krbPrincipalName=${escapeFilterValue(principal)})`);
  if (members.length > 1) {
    throw new Error('Multiple LDAP members have the same Kerberos principal.');
  }
  return members.at(0) ?? null;
}


/**
 * DN を比較できる形に揃える（大文字小文字と、区切りの周りの空白の違いをなくす）。
 *
 * @param dn - DN
 * @returns 揃えた DN
 */
export function normalizeDn(dn: string): string {
  // 値に含まれるカンマ（`\,`）では区切らない
  return dn
    .split(/(?<!\\),/)
    .map((rdn) => rdn.split('=').map((part) => part.trim()).join('=').toLowerCase())
    .join(',');
}


/**
 * DN を、基点からの相対 DN（`normalizeDn` で揃えたもの）にする。
 *
 * @param dn - DN
 * @param baseDn - 基点の DN
 * @returns 相対 DN（基点の配下でない場合は、揃えただけの DN）
 */
function toRelativeDn(dn: string, baseDn: string): string {
  const normalized = normalizeDn(dn);
  const suffix = `,${normalizeDn(baseDn)}`;
  return normalized.endsWith(suffix) ? normalized.slice(0, -suffix.length) : normalized;
}


/**
 * 会員の DN（基点からの相対 DN）から会員IDを取り出す。
 *
 * @param dn - 相対 DN
 * @returns 会員ID。会員の DN でない場合は `null`
 */
function getMemberIdFromDn(dn: string): string | null {
  return /^uid=([^,]+),ou=people$/.exec(dn)?.[1] ?? null;
}


/**
 * DN（基点からの相対 DN）のうち、会員のものを会員IDにする。
 *
 * @param dns - 相対 DN
 * @returns 会員ID（会員以外の DN は含まない）
 */
function toMemberIds(dns: string[]): string[] {
  return dns.map((dn) => getMemberIdFromDn(dn)).filter((id) => id !== null);
}


/**
 * 組織のエントリの種類を判定する。
 *
 * @param entry - LDAP のエントリ
 * @returns 種類。部署・役職・グループのいずれでもない場合は `null`
 */
function getOrganizationEntryType(entry: Entry): LdapOrganizationEntry['type'] | null {
  const objectClasses = new Set(getValues(entry, 'objectClass').map((value) => value.toLowerCase()));
  if (objectClasses.has('organizationalunit')) {
    return 'department';
  }
  if (objectClasses.has('organizationalrole')) {
    return 'role';
  }
  return objectClasses.has('groupofnames') ? 'group' : null;
}


/**
 * 組織の部署・役職・グループを取得する。
 *
 * @returns 組織のエントリ
 * @throws LDAP から取得できない場合や、組織を読み取る権限がない場合
 */
export async function fetchOrganizationEntries(): Promise<LdapOrganizationEntry[]> {
  const entries = await withClient(async (client, baseDn) => {
    const { searchEntries } = await client.search(`ou=organization,${baseDn}`, {
      scope: 'sub',
      filter: '(|(objectClass=organizationalUnit)(objectClass=organizationalRole)(objectClass=groupOfNames))',
      attributes: ORGANIZATION_ATTRIBUTES,
      paged: true,
    });
    return searchEntries.map((entry): LdapOrganizationEntry | null => {
      const type = getOrganizationEntryType(entry);
      if (!type) {
        return null;
      }
      const nameAttribute = type === 'department' ? 'ou' : 'cn';
      const getDns = (attribute: string): string[] => (
        getValues(entry, attribute).map((dn) => toRelativeDn(dn, baseDn))
      );
      const members = getDns('member');
      return {
        dn: toRelativeDn(entry.dn, baseDn),
        type,
        name: getValues(entry, `${nameAttribute};lang-ja`).at(0) ?? getValues(entry, nameAttribute).at(0) ?? '',
        occupantIds: toMemberIds(getDns('roleOccupant')),
        deputyOf: getDns('deputyOfRole'),
        superiors: getDns('superiorRole'),
        memberIds: toMemberIds(members),
        memberDns: members.filter((dn) => getMemberIdFromDn(dn) === null),
      };
    }).filter((entry) => entry !== null);
  });
  if (entries.length === 0) {
    // 読み取りの権限がない場合も、エラーではなく0件になる
    throw new Error('No organization entries are readable in LDAP.');
  }
  return entries;
}
