// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchMembers, fetchOrganizationEntries } from './ldap';
import {
  findHeadRole, getAdministratorIds, getMemberTitles, getParentDn, getSiteDepartmentMemberIds, isBureau, isDivision,
  loadOrganization,
} from './organization';
import { createOrganization, DEPARTMENTS, ROLES } from './organization.fixture';

import type { LdapMember, LdapOrganizationEntry } from './ldap';


vi.mock(import('./ldap'), async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMembers: vi.fn(),
  fetchOrganizationEntries: vi.fn(),
}));


/**
 * 組織のエントリを作る。
 *
 * @param values - 既定値から変える項目
 * @returns エントリ
 */
const createEntry = (
  values: Pick<LdapOrganizationEntry, 'dn' | 'type'> & Partial<LdapOrganizationEntry>,
): LdapOrganizationEntry => ({
  name: '名前', occupantIds: [], deputyOf: [], superiors: [], memberIds: [], memberDns: [], ...values,
});


/**
 * 会員を作る。
 *
 * @param memberId - 会員ID
 * @param membershipStatus - 在籍状況
 * @param name - 氏名
 * @returns 会員
 */
const createMember = (memberId: string, membershipStatus: string | null, name: string | null): LdapMember => ({
  memberId,
  membershipStatus,
  name,
  cuId: null,
  email: null,
  discordUserId: null,
  twitterUsername: null,
  githubUsername: null,
});


beforeEach(() => {
  vi.stubEnv('LDAP_SITE_DEPARTMENT', 'OU=Site, ou=dev, ou=organization');
});


describe('部署の階層', () => {
  it('親の DN を返す', () => {
    expect(getParentDn('cn=chief,ou=system')).toBe('ou=system');
    expect(getParentDn(String.raw`cn=a\,b,ou=system`)).toBe('ou=system');
    expect(getParentDn('ou=organization')).toBe('');
  });

  it('組織の直下を局、局の直下を課とし、班や委員会は含めない', () => {
    const organization = createOrganization();
    const { dev, pr, system, site, design, press } = DEPARTMENTS;

    expect(Object.values(DEPARTMENTS).filter((dn) => isBureau(dn))).toEqual([dev, pr]);
    expect(Object.values(DEPARTMENTS).filter((dn) => isDivision(organization, dn)))
      .toEqual([system, site, design, press]);
  });

  it('部署の長は、上位の役職も代理元の役職も持たない役職', () => {
    const organization = createOrganization();

    expect(findHeadRole(organization, DEPARTMENTS.system)?.dn).toBe(ROLES.systemChief);
    expect(findHeadRole(organization, DEPARTMENTS.press)).toBeUndefined();
  });
});


describe('getAdministratorIds', () => {
  it('役員会の役職・局長の在任者と、サイト運用部署の会員だけが管理者になる', () => {
    expect([...getAdministratorIds(createOrganization())].toSorted((a, b) => a.localeCompare(b))).toEqual([
      'auditor', 'dev-director', 'legal', 'pr-director', 'president', 'site-a', 'site-b', 'vice-president',
    ]);
  });

  it.each([undefined, '', 'ou=unknown,ou=organization'])(
    'サイト運用部署が分からない場合は、役員だけが管理者になる: %j',
    (dn) => {
      vi.stubEnv('LDAP_SITE_DEPARTMENT', dn);

      expect(getSiteDepartmentMemberIds(createOrganization())).toEqual([]);
      expect(getAdministratorIds(createOrganization())).toContain('president');
    },
  );
});


describe('getSiteDepartmentMemberIds', () => {
  it('配下の部署の会員と、役職の在任者を含む', () => {
    vi.stubEnv('LDAP_SITE_DEPARTMENT', DEPARTMENTS.system);

    expect(getSiteDepartmentMemberIds(createOrganization()).toSorted((a, b) => a.localeCompare(b))).toEqual([
      'system-accountant', 'system-chief', 'system-deputy', 'system-member', 'web-leader', 'web-member',
    ]);
  });
});


describe('getMemberTitles', () => {
  const organization = createOrganization({
    occupants: {
      legal: ['member'],
      devDeputy: ['member'],
      systemDeputy: ['member'],
      systemAccountant: ['member'],
      webLeader: ['member'],
    },
  });

  it('役員会の役職、上位の部署の役職の順に並べ、役員会の役職には部署名を付けない', () => {
    expect(getMemberTitles(organization, 'member', null).map(({ name }) => name)).toEqual([
      '法務', '開発局 局長代理', 'システム課 会計', 'システム課 副課長', 'Web班 班長',
    ]);
  });

  it('公開する役職を選んでいなければ、副課長以上の役職を公開する', () => {
    const titles = getMemberTitles(organization, 'member', null);

    expect(titles.filter(({ isPublic }) => isPublic).map(({ dn }) => dn))
      .toEqual([ROLES.legal, ROLES.devDeputy, ROLES.systemDeputy]);
  });

  it('公開する役職を選んでいれば、選んだものだけを公開する', () => {
    // 就いていない役職（会長）を選んでも、肩書にはならない
    const titles = getMemberTitles(organization, 'member', [ROLES.webLeader, ROLES.president]);

    expect(titles.filter(({ isPublic }) => isPublic).map(({ dn }) => dn)).toEqual([ROLES.webLeader]);
    expect(getMemberTitles(organization, 'member', []).some(({ isPublic }) => isPublic)).toBe(false);
  });
});


describe('loadOrganization', () => {
  const NOW = new Date('2026-11-17T00:00:00Z');

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    // 前のテストで読み込んだ組織を使い回さないようにする
    Reflect.deleteProperty(globalThis, Symbol.for('terminal-website.organization'));
    vi.mocked(fetchMembers).mockReset().mockResolvedValue([
      createMember('1', 'active', '太郎'), createMember('2', 'withdrawn', '花子'), createMember('3', 'inactive', null),
    ]);
    vi.mocked(fetchOrganizationEntries).mockReset().mockResolvedValue([
      createEntry({ dn: DEPARTMENTS.system, type: 'department', name: 'システム課' }),
      createEntry({ dn: ROLES.systemChief, type: 'role', name: '課長', occupantIds: ['1', '2', '9'] }),
      createEntry({ dn: `cn=members,${DEPARTMENTS.system}`, type: 'group', memberIds: ['1', '2', '3'] }),
      createEntry({ dn: `cn=other,${DEPARTMENTS.system}`, type: 'group', memberIds: ['1'] }),
      createEntry({ dn: 'cn=board,ou=organization', type: 'group', memberDns: [ROLES.devDirector] }),
    ]);
    return () => vi.useRealTimers();
  });

  it('在籍していない会員を、役職の在任者と部署の所属会員から除く', async () => {
    const organization = await loadOrganization();

    expect(organization.roles).toMatchObject([{ dn: ROLES.systemChief, occupantIds: ['1'] }]);
    expect([...organization.departments.values()]).toEqual([
      { dn: DEPARTMENTS.system, name: 'システム課', memberIds: ['1', '3'] },
    ]);
    expect(organization.boardRoleDns).toEqual(new Set([ROLES.devDirector]));
    expect(organization.memberNames).toEqual(new Map([['1', '太郎'], ['3', '3']]));
  });

  it('在籍中の会員が連携した Discord のアカウントだけを含める', async () => {
    vi.mocked(fetchMembers).mockResolvedValue([
      { ...createMember('1', 'active', '太郎'), discordUserId: '80351110224678912' },
      { ...createMember('2', 'withdrawn', '花子'), discordUserId: '80351110224678913' },
      createMember('3', 'active', '次郎'),
    ]);

    const organization = await loadOrganization();
    expect(organization.discordUserIds).toEqual(new Map([['1', '80351110224678912']]));
  });

  it('1分間は使い回し、isFresh を指定すると読み込み直す', async () => {
    await loadOrganization();
    vi.advanceTimersByTime(59_999);
    await loadOrganization();
    expect(fetchMembers).toHaveBeenCalledTimes(1);

    await loadOrganization({ isFresh: true });
    expect(fetchMembers).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(60_000);
    await loadOrganization();
    expect(fetchMembers).toHaveBeenCalledTimes(3);
  });

  it('同時に呼び出されても、1回だけ読み込む', async () => {
    const [first, second] = await Promise.all([loadOrganization(), loadOrganization({ isFresh: true })]);

    expect(first).toBe(second);
    expect(fetchMembers).toHaveBeenCalledTimes(1);
  });

  it('読み込めない場合は、期限が切れた古い情報を使わずにエラーにし、次の呼び出しで読み込み直す', async () => {
    await loadOrganization();
    vi.advanceTimersByTime(60_000);
    vi.mocked(fetchMembers).mockRejectedValueOnce(new Error('timeout'));

    await expect(loadOrganization()).rejects.toThrow('timeout');
    await expect(loadOrganization()).resolves.toBeDefined();
  });
});
