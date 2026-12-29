import { readFile } from 'node:fs/promises';

import { Client } from 'ldapts';

import { normalizeCuId } from '@/utils/cu-id';

import type { Entry } from 'ldapts';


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
const MEMBER_ATTRIBUTES = ['uid', 'cn', 'cn;lang-ja', 'mail', 'schacPersonalUniqueCode', 'cutMembershipStatus'];


/**
 * LDAP の会員。
 */
export type LdapMember = {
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
  return {
    memberId,
    cuId: studentId ? normalizeCuId(studentId) : null,
    name: getValues(entry, 'cn;lang-ja').at(0) ?? getValues(entry, 'cn').at(0) ?? null,
    email: getValues(entry, 'mail')
      .find((email) => email.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(email)) ?? null,
    membershipStatus: getValues(entry, 'cutMembershipStatus').at(0)?.toLowerCase() ?? null,
  };
}


/**
 * 会員を LDAP で検索する。
 *
 * @param condition - 会員を絞り込む検索フィルター（省略した場合はすべての会員）
 * @returns 見つかった会員
 * @throws LDAP の接続設定がされていない場合や、検索に失敗した場合
 */
async function searchMembers(condition = ''): Promise<LdapMember[]> {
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
    const { searchEntries } = await client.search(`ou=people,${config.baseDn}`, {
      scope: 'one',
      filter: `(&(objectClass=inetOrgPerson)${condition})`,
      attributes: MEMBER_ATTRIBUTES,
      paged: true,
    });
    return searchEntries.map((entry) => toMember(entry)).filter((member) => member !== null);
  } finally {
    await client.unbind().catch(() => {});
  }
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
