// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

import { Client } from 'ldapts';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchMembers, fetchOrganizationEntries, findMemberByPrincipal, isLdapConfigured, normalizeDn } from './ldap';

import type { Entry } from 'ldapts';


vi.mock(import('ldapts'));


/**
 * LDAP の検索で見つかるエントリを設定する。
 *
 * @param searchEntries - エントリ
 */
function setSearchEntries(...searchEntries: Entry[]): void {
  vi.mocked(Client.prototype.search).mockResolvedValue({ searchEntries, searchReferences: [] });
}


beforeEach(() => {
  vi.mocked(Client.prototype.search).mockReset();
  vi.mocked(Client.prototype.bind).mockReset().mockResolvedValue();
  vi.mocked(Client.prototype.unbind).mockReset().mockResolvedValue();
  vi.stubEnv('LDAP_URL', 'ldaps://ldap.example.com');
  vi.stubEnv('LDAP_USERNAME', 'cn=service');
  vi.stubEnv('LDAP_PASSWORD', 'password');
  vi.stubEnv('LDAP_BASE', 'dc=example,dc=com');
  vi.stubEnv('LDAP_CA_FILE', undefined);
});


describe('normalizeDn', () => {
  it('大文字小文字と、区切りの周りの空白の違いをなくす', () => {
    expect(normalizeDn('CN = Chief , OU=System,ou=Organization')).toBe('cn=chief,ou=system,ou=organization');
  });

  it('値に含まれるカンマでは区切らない', () => {
    expect(normalizeDn(String.raw`cn=A\, B, ou=X`)).toBe(String.raw`cn=a\, b,ou=x`);
  });
});


describe('fetchMembers', () => {
  it('会員の情報に変換する', async () => {
    setSearchEntries({
      'dn': 'uid=14,ou=people,dc=example,dc=com',
      'uid': '14',
      'cn': ['Taro Chukyo'],
      'cn;lang-ja': '中京 太郎',
      'mail': ['太郎@example.com', 'taro@example.com', 'second@example.com'],
      'schacPersonalUniqueCode': ['urn:other:1', 'urn:schac:personaluniquecode:jp:studentID:example.com:x00001M'],
      'cutMembershipStatus': 'Active',
      'cutExternalAccount': [
        'github:1 {"displayName":"octo-cat"}', 'discord:80351110224678912 {"displayName":"Nelly"}',
      ],
    });

    expect(await fetchMembers()).toEqual([{
      memberId: '14',
      cuId: 'X00001m',
      name: '中京 太郎',
      email: 'taro@example.com',
      membershipStatus: 'active',
      discordUserId: '80351110224678912',
      twitterUsername: null,
      githubUsername: 'octo-cat',
    }]);
  });

  it('登録されていない項目は null にし、会員IDのないエントリは除く', async () => {
    setSearchEntries(
      { dn: 'uid=15,ou=people,dc=example,dc=com', uid: Buffer.from('15'), cn: 'Hanako', mail: [] },
      { dn: 'cn=service,ou=people,dc=example,dc=com', cn: 'service' },
    );

    expect(await fetchMembers()).toEqual([{
      memberId: '15',
      cuId: null,
      name: 'Hanako',
      email: null,
      membershipStatus: null,
      discordUserId: null,
      twitterUsername: null,
      githubUsername: null,
    }]);
  });

  it('検索に失敗しても、接続を閉じる', async () => {
    vi.mocked(Client.prototype.search).mockRejectedValue(new Error('timeout'));

    await expect(fetchMembers()).rejects.toThrow('timeout');
    expect(Client.prototype.unbind).toHaveBeenCalledOnce();
  });

  it.each(['LDAP_URL', 'LDAP_USERNAME', 'LDAP_PASSWORD'])('%s が設定されていなければ、接続しない', async (name) => {
    vi.stubEnv(name, '');

    expect(isLdapConfigured()).toBe(false);
    await expect(fetchMembers()).rejects.toThrow('LDAP is not configured');
    expect(Client.prototype.bind).not.toHaveBeenCalled();
  });
});


describe('findMemberByPrincipal', () => {
  it('principal に含まれる記号で、検索の条件を変えられない', async () => {
    setSearchEntries();

    expect(await findMemberByPrincipal(String.raw`*)(uid=\1@EXAMPLE.COM`)).toBeNull();
    expect(vi.mocked(Client.prototype.search).mock.calls).toEqual([
      ['ou=people,dc=example,dc=com', expect.objectContaining({
        filter: String.raw`(&(objectClass=inetOrgPerson)(krbPrincipalName=\2a\29\28uid=\5c1@EXAMPLE.COM))`,
      })],
    ]);
  });

  it('複数の会員が見つかった場合は、どちらかを選ばずにエラーにする', async () => {
    setSearchEntries({ dn: 'uid=1', uid: '1' }, { dn: 'uid=2', uid: '2' });

    await expect(findMemberByPrincipal('1@EXAMPLE.COM')).rejects.toThrow('Multiple LDAP members');
  });
});


describe('fetchOrganizationEntries', () => {
  it('部署・役職・グループを、基点からの相対 DN で返す', async () => {
    setSearchEntries(
      {
        'dn': 'ou=System,ou=organization,DC=example,DC=com',
        'objectClass': ['top', 'organizationalUnit'],
        'ou': 'system',
        'ou;lang-ja': 'システム課',
      },
      {
        dn: 'cn=deputy-chief,ou=system,ou=organization,dc=example,dc=com',
        objectClass: ['organizationalRole'],
        cn: 'deputy-chief',
        roleOccupant: ['uid=14,ou=people,dc=example,dc=com', 'cn=service,dc=example,dc=com'],
        deputyOfRole: 'cn=chief,ou=system,ou=organization,dc=example,dc=com',
      },
      {
        dn: 'cn=board,ou=organization,dc=example,dc=com',
        objectClass: ['groupOfNames'],
        cn: 'board',
        member: ['uid=15,ou=People,dc=example,dc=com', 'cn=chief,ou=system,ou=organization,dc=example,dc=com'],
      },
      { dn: 'cn=other,ou=organization,dc=example,dc=com', objectClass: ['device'], cn: 'other' },
    );

    const empty = { occupantIds: [], deputyOf: [], superiors: [], memberIds: [], memberDns: [] };
    expect(await fetchOrganizationEntries()).toEqual([
      { ...empty, dn: 'ou=system,ou=organization', type: 'department', name: 'システム課' },
      {
        ...empty,
        dn: 'cn=deputy-chief,ou=system,ou=organization',
        type: 'role',
        name: 'deputy-chief',
        occupantIds: ['14'],
        deputyOf: ['cn=chief,ou=system,ou=organization'],
      },
      {
        ...empty,
        dn: 'cn=board,ou=organization',
        type: 'group',
        name: 'board',
        memberIds: ['15'],
        memberDns: ['cn=chief,ou=system,ou=organization'],
      },
    ]);
  });

  it('1件も読み取れない場合は、組織がないものとせずエラーにする', async () => {
    setSearchEntries();

    await expect(fetchOrganizationEntries()).rejects.toThrow('No organization entries');
  });
});
