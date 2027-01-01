// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

import { fetchMembers, fetchOrganizationEntries, normalizeDn } from '@/lib/ldap';
import { logger } from '@/lib/logger';
import { isCurrentMembershipStatus } from '@/utils/membership';


/**
 * 組織の情報を使い回す期間（ms）。
 *
 * 役職や所属の変更は、ページの表示にはこの期間が過ぎた後に反映される（操作の権限は、毎回読み込み直して判定する）。
 */
const CACHE_TTL = 60 * 1000;


/**
 * 役員会の DN。配下の役職と、役員会の `member` に挙がった役職（各局の局長）の在任者が役員になる（cluvela と同じ）。
 */
const BOARD_DN = 'cn=board,ou=organization';


/**
 * 組織を置く場所の DN。直下の部署が局になる。
 */
const ORGANIZATION_DN = 'ou=organization';


/**
 * 部署。
 */
export type Department = {
  /** DN（基点からの相対 DN） */
  dn: string;
  /** 名前（例: `システム開発課`） */
  name: string;
  /** 所属会員の会員ID（配下の部署の所属会員や、役職の在任者は含まない） */
  memberIds: string[];
};


/**
 * 役職。
 */
export type OrganizationRole = {
  /** DN（基点からの相対 DN） */
  dn: string;
  /** 役職名（例: `課長`） */
  name: string;
  /** 在任者の会員ID */
  occupantIds: string[];
  /** 代理元の役職の DN */
  deputyOf: string[];
  /** 上位の役職の DN */
  superiors: string[];
};


/**
 * ある時点の組織。在籍していない会員は、役職の在任者や部署の所属会員に含めない。
 */
export type Organization = {
  departments: ReadonlyMap<string, Department>;
  roles: readonly OrganizationRole[];
  /** 役員会の `member` に挙がった役職の DN */
  boardRoleDns: ReadonlySet<string>;
  /** 在籍中の会員の氏名（会員IDごと） */
  memberNames: ReadonlyMap<string, string>;
  /** 会員が連携した Discord のアカウントのユーザーID（会員IDごと。連携していない会員は含まない） */
  discordUserIds: ReadonlyMap<string, string>;
};


/**
 * 組織の情報の読み込みの状態。
 */
type OrganizationRuntime = {
  organization: Organization | null;
  /** 読み込みを始めた日時（ms） */
  loadedAt: number;
  loading: Promise<Organization> | null;
  /** サイト運用部署の設定の誤りを、ログに記録したかどうか */
  isSiteDepartmentWarned: boolean;
};


/**
 * `globalThis` に読み込みの状態を保存するキー（ページと Server Action は別々にバンドルされるため、`globalThis` で共有する）。
 */
const RUNTIME_KEY = Symbol.for('terminal-website.organization');


/**
 * 読み込みの状態を返す。
 *
 * @returns 読み込みの状態
 */
function getRuntime(): OrganizationRuntime {
  const store = globalThis as unknown as Record<symbol, OrganizationRuntime | undefined>;
  store[RUNTIME_KEY] ??= { organization: null, loadedAt: 0, loading: null, isSiteDepartmentWarned: false };
  return store[RUNTIME_KEY];
}


/**
 * 組織の情報を LDAP から読み込む。
 *
 * @returns 組織
 * @throws LDAP から取得できない場合
 */
async function fetchOrganization(): Promise<Organization> {
  const [entries, members] = await Promise.all([fetchOrganizationEntries(), fetchMembers()]);
  const memberNames = new Map(members
    .filter((member) => isCurrentMembershipStatus(member.membershipStatus))
    .map((member) => [member.memberId, member.name ?? member.memberId]));
  const toCurrentIds = (ids: readonly string[]): string[] => ids.filter((id) => memberNames.has(id));

  const departments = new Map(entries
    .filter((entry) => entry.type === 'department')
    .map((entry): [string, Department] => [entry.dn, { dn: entry.dn, name: entry.name, memberIds: [] }]));
  const boardRoleDns = new Set<string>();
  const groups = entries.filter((entry) => entry.type === 'group');
  for (const group of groups) {
    if (group.dn === BOARD_DN) {
      for (const dn of group.memberDns) {
        boardRoleDns.add(dn);
      }
    } else if (group.dn.startsWith('cn=members,')) {
      departments.get(getParentDn(group.dn))?.memberIds.push(...toCurrentIds(group.memberIds));
    }
  }
  return {
    departments,
    roles: entries
      .filter((entry) => entry.type === 'role')
      .map(({ dn, name, occupantIds, deputyOf, superiors }) => ({
        dn, name, occupantIds: toCurrentIds(occupantIds), deputyOf, superiors,
      })),
    boardRoleDns,
    memberNames,
    discordUserIds: new Map(members.flatMap(({ memberId, discordUserId }): [string, string][] => (
      discordUserId !== null && memberNames.has(memberId) ? [[memberId, discordUserId]] : []
    ))),
  };
}


/**
 * 組織の情報を取得する。
 *
 * 読み込めない場合に、以前に読み込んだ期限切れの情報は使わない（役職を外れた人の権限が残らないようにするため）。
 *
 * @param options - `isFresh` が `true` の場合は、使い回さずに読み込み直す（権限が必要な操作で指定する）
 * @returns 組織
 * @throws LDAP から取得できない場合
 */
export async function loadOrganization(options: { isFresh?: boolean } = {}): Promise<Organization> {
  const runtime = getRuntime();
  if (!options.isFresh && runtime.organization && Date.now() - runtime.loadedAt < CACHE_TTL) {
    return runtime.organization;
  }
  if (!runtime.loading) {
    const startedAt = Date.now();
    runtime.loading = fetchOrganization()
      .then((organization) => {
        runtime.organization = organization;
        runtime.loadedAt = startedAt;
        return organization;
      })
      .finally(() => {
        runtime.loading = null;
      });
  }
  return await runtime.loading;
}


/**
 * DN の親（先頭の RDN を除いた DN）を返す。
 *
 * @param dn - DN
 * @returns 親の DN（親がない場合は空文字列）
 */
export function getParentDn(dn: string): string {
  return dn.split(/(?<!\\),/).slice(1).join(',');
}


/**
 * DN が、別の DN の配下（その DN 自身は含まない）にあるかどうかを判定する。
 *
 * @param dn - 判定する DN
 * @param ancestorDn - 上位の DN
 * @returns 配下にある場合は `true`
 */
function isUnder(dn: string, ancestorDn: string): boolean {
  return dn.endsWith(`,${ancestorDn}`);
}


/**
 * 部署が局（組織の直下の部署）かどうかを判定する。
 *
 * @param dn - 部署の DN
 * @returns 局の場合は `true`
 */
export function isBureau(dn: string): boolean {
  return getParentDn(dn) === ORGANIZATION_DN;
}


/**
 * 部署が課（局の直下の部署）かどうかを判定する。
 *
 * @param organization - 組織
 * @param dn - 部署の DN
 * @returns 課の場合は `true`
 */
export function isDivision(organization: Organization, dn: string): boolean {
  const parentDn = getParentDn(dn);
  // 役員会（部署ではない）の配下の委員会を除く
  return isBureau(parentDn) && organization.departments.has(parentDn);
}


/**
 * 役職を DN で探す。
 *
 * @param organization - 組織
 * @param dn - 役職の DN
 * @returns 役職。存在しない場合は `undefined`
 */
export function findRole(organization: Organization, dn: string): OrganizationRole | undefined {
  return organization.roles.find((role) => role.dn === dn);
}


/**
 * 部署の長の役職（部署の直下の役職のうち、上位の役職も代理元の役職も持たないもの。局長・課長・班長など）を探す。
 *
 * @param organization - 組織
 * @param departmentDn - 部署の DN
 * @returns 部署の長の役職。存在しない場合は `undefined`
 */
export function findHeadRole(organization: Organization, departmentDn: string): OrganizationRole | undefined {
  return organization.roles
    .filter((role) => (
      getParentDn(role.dn) === departmentDn && role.deputyOf.length === 0 && role.superiors.length === 0
    ))
    .toSorted((a, b) => a.dn.localeCompare(b.dn))
    .at(0);
}


/**
 * 役職の代理者（`deputyOfRole` がその役職を指す役職の在任者）を取得する。
 *
 * @param organization - 組織
 * @param roleDn - 代理元の役職の DN
 * @returns 代理者の会員ID
 */
export function getDeputyIds(organization: Organization, roleDn: string): string[] {
  return organization.roles.filter((role) => role.deputyOf.includes(roleDn)).flatMap((role) => role.occupantIds);
}


/**
 * 役職の表示名を返す。部署名を付けるが、役員会の直下の役職と、役員会の直下の委員会の役職は、役職名だけにする（cluvela と同じ）。
 *
 * @param organization - 組織
 * @param role - 役職
 * @returns 表示名（例: `システム開発課 課長`・`会長`）
 */
function getRoleDisplayName(organization: Organization, role: OrganizationRole): string {
  const department = organization.departments.get(getParentDn(role.dn));
  return department && getParentDn(department.dn) !== BOARD_DN ? `${department.name} ${role.name}` : role.name;
}


/**
 * 役職が副課長以上（役員会の配下の役職か、局・課の長とその代理）かどうかを判定する。
 *
 * @param organization - 組織
 * @param role - 役職
 * @returns 副課長以上の場合は `true`
 */
function isDeputyChiefOrAbove(organization: Organization, role: OrganizationRole): boolean {
  if (isUnder(role.dn, BOARD_DN)) {
    return true;
  }
  const departmentDn = getParentDn(role.dn);
  if (!isBureau(departmentDn) && !isDivision(organization, departmentDn)) {
    return false;
  }
  const head = findHeadRole(organization, departmentDn);
  return head !== undefined && (role.dn === head.dn || role.deputyOf.includes(head.dn));
}


/**
 * 会員の肩書（就いている役職）。
 */
export type MemberTitle = {
  /** 役職の DN（基点からの相対 DN） */
  dn: string;
  /** 表示名（例: `システム開発課 課長`） */
  name: string;
  /** 著者のプロフィールページで公開するかどうか */
  isPublic: boolean;
};


/**
 * 役職を表示する順番（役員会の役職が最初で、次に上位の部署の役職）を返す。
 *
 * @param dn - 役職の DN
 * @returns 順番を表す数値（小さいほど先に表示する）
 */
function getRoleRank(dn: string): number {
  return isUnder(dn, BOARD_DN) ? 0 : dn.split(/(?<!\\),/).length;
}


/**
 * 会員の肩書を取得する。
 *
 * @param organization - 組織
 * @param memberId - 会員ID
 * @param publicRoleDns - 会員が公開することを選んだ役職の DN（一度も選んでいない場合は `null` で、副課長以上の役職を公開する）
 * @returns 肩書（役員会の役職、上位の部署の役職の順）
 */
export function getMemberTitles(
  organization: Organization,
  memberId: string,
  publicRoleDns: readonly string[] | null,
): MemberTitle[] {
  return organization.roles
    .filter((role) => role.occupantIds.includes(memberId))
    .toSorted((a, b) => getRoleRank(a.dn) - getRoleRank(b.dn) || a.dn.localeCompare(b.dn))
    .map((role) => ({
      dn: role.dn,
      name: getRoleDisplayName(organization, role),
      isPublic: publicRoleDns ? publicRoleDns.includes(role.dn) : isDeputyChiefOrAbove(organization, role),
    }));
}


/**
 * 役員（役員会の配下の役職か、役員会の `member` に挙がった役職の在任者）を取得する。
 *
 * @param organization - 組織
 * @returns 役員の会員ID
 */
function getOfficerIds(organization: Organization): string[] {
  return organization.roles
    .filter((role) => isUnder(role.dn, BOARD_DN) || organization.boardRoleDns.has(role.dn))
    .flatMap((role) => role.occupantIds);
}


/**
 * サイト運用部署の DN を環境変数から読み取る。
 *
 * - `LDAP_SITE_DEPARTMENT`: サイト運用部署の DN（基点からの相対 DN。省略した場合は、サイト運用部署がないものとして扱う）
 *
 * @returns DN。設定されていない場合は `null`
 */
export function getSiteDepartmentDn(): string | null {
  const dn = process.env.LDAP_SITE_DEPARTMENT?.trim();
  return dn ? normalizeDn(dn) : null;
}


/**
 * サイト運用部署（配下の部署を含む）の所属会員と、役職の在任者を取得する。
 *
 * @param organization - 組織
 * @returns 会員ID
 */
export function getSiteDepartmentMemberIds(organization: Organization): string[] {
  const siteDepartmentDn = getSiteDepartmentDn();
  if (!siteDepartmentDn || !organization.departments.has(siteDepartmentDn)) {
    const runtime = getRuntime();
    if (!runtime.isSiteDepartmentWarned) {
      runtime.isSiteDepartmentWarned = true;
      logger.warn('LDAP_SITE_DEPARTMENT is not set, or the department is not found in LDAP.');
    }
    return [];
  }
  return [
    ...[...organization.departments.values()]
      .filter(({ dn }) => dn === siteDepartmentDn || isUnder(dn, siteDepartmentDn))
      .flatMap(({ memberIds }) => memberIds),
    ...organization.roles.filter(({ dn }) => isUnder(dn, siteDepartmentDn)).flatMap(({ occupantIds }) => occupantIds),
  ];
}


/**
 * 管理者（役員と、サイト運用部署の会員）を取得する。
 *
 * @param organization - 組織
 * @returns 管理者の会員ID
 */
export function getAdministratorIds(organization: Organization): Set<string> {
  return new Set([...getOfficerIds(organization), ...getSiteDepartmentMemberIds(organization)]);
}
