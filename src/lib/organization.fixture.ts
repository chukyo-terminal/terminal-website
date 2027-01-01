// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

/**
 * テストで使う組織。在任者の会員IDは、どの役職の人かが分かるように、数字ではなく名前にしている。
 *
 * - 役員会: 会長・副会長（会長の代理）・法務（執行委員会）、運営監査（監査委員会）
 * - 開発局: 局長・局長代理
 *   - システム課: 課長・副課長・会計（課長の部下）
 *     - Web班: 班長
 *   - サイト課（サイト運用部署）
 * - 広報局: 局長
 *   - デザイン課: 課長（空席）・副課長
 *   - 取材課: 役職なし
 */

import type { Department, Organization, OrganizationRole } from './organization';


/**
 * 部署の DN。
 */
export const DEPARTMENTS = {
  executive: 'ou=executive-ctte,cn=board,ou=organization',
  audit: 'ou=audit-ctte,cn=board,ou=organization',
  dev: 'ou=dev,ou=organization',
  system: 'ou=system,ou=dev,ou=organization',
  web: 'ou=web,ou=system,ou=dev,ou=organization',
  site: 'ou=site,ou=dev,ou=organization',
  pr: 'ou=pr,ou=organization',
  design: 'ou=design,ou=pr,ou=organization',
  press: 'ou=press,ou=pr,ou=organization',
} as const;


/**
 * 役職の DN。
 */
export const ROLES = {
  president: `cn=president,${DEPARTMENTS.executive}`,
  vicePresident: `cn=vice-president,${DEPARTMENTS.executive}`,
  legal: `cn=legal-manager,${DEPARTMENTS.executive}`,
  auditor: `cn=operational-auditor,${DEPARTMENTS.audit}`,
  devDirector: `cn=director,${DEPARTMENTS.dev}`,
  devDeputy: `cn=deputy-director,${DEPARTMENTS.dev}`,
  prDirector: `cn=director,${DEPARTMENTS.pr}`,
  systemChief: `cn=chief,${DEPARTMENTS.system}`,
  systemDeputy: `cn=deputy-chief,${DEPARTMENTS.system}`,
  systemAccountant: `cn=accountant,${DEPARTMENTS.system}`,
  webLeader: `cn=leader,${DEPARTMENTS.web}`,
  designChief: `cn=chief,${DEPARTMENTS.design}`,
  designDeputy: `cn=deputy-chief,${DEPARTMENTS.design}`,
} as const;


/**
 * 組織を作る。
 *
 * @param overrides - 既定値から変える、役職の在任者（`occupants`）と部署の所属会員（`members`）
 * @returns 組織
 */
export function createOrganization(overrides: {
  occupants?: Partial<Record<keyof typeof ROLES, string[]>>;
  members?: Partial<Record<keyof typeof DEPARTMENTS, string[]>>;
} = {}): Organization {
  const members = { system: ['system-member'], web: ['web-member'], site: ['site-a', 'site-b'], ...overrides.members };
  const createDepartment = (key: keyof typeof DEPARTMENTS, name: string): Department => ({
    dn: DEPARTMENTS[key], name, memberIds: members[key as keyof typeof members] ?? [],
  });
  const createRole = (
    key: keyof typeof ROLES,
    name: string,
    occupantIds: string[],
    relations: Partial<Pick<OrganizationRole, 'deputyOf' | 'superiors'>> = {},
  ): OrganizationRole => ({
    dn: ROLES[key], name, occupantIds: overrides.occupants?.[key] ?? occupantIds, deputyOf: [], superiors: [],
    ...relations,
  });

  const departments = [
    createDepartment('executive', '執行委員会'),
    createDepartment('audit', '監査委員会'),
    createDepartment('dev', '開発局'),
    createDepartment('system', 'システム課'),
    createDepartment('web', 'Web班'),
    createDepartment('site', 'サイト課'),
    createDepartment('pr', '広報局'),
    createDepartment('design', 'デザイン課'),
    createDepartment('press', '取材課'),
  ];
  return {
    departments: new Map(departments.map((department) => [department.dn, department])),
    roles: [
      createRole('president', '会長', ['president']),
      createRole('vicePresident', '副会長', ['vice-president'], { deputyOf: [ROLES.president] }),
      createRole('legal', '法務', ['legal']),
      createRole('auditor', '運営監査', ['auditor']),
      createRole('devDirector', '局長', ['dev-director']),
      createRole('devDeputy', '局長代理', ['dev-deputy'], { deputyOf: [ROLES.devDirector] }),
      createRole('prDirector', '局長', ['pr-director']),
      createRole('systemChief', '課長', ['system-chief']),
      createRole('systemDeputy', '副課長', ['system-deputy'], { deputyOf: [ROLES.systemChief] }),
      createRole('systemAccountant', '会計', ['system-accountant'], { superiors: [ROLES.systemChief] }),
      createRole('webLeader', '班長', ['web-leader']),
      createRole('designChief', '課長', []),
      createRole('designDeputy', '副課長', ['design-deputy'], { deputyOf: [ROLES.designChief] }),
    ],
    boardRoleDns: new Set([ROLES.devDirector, ROLES.prDirector]),
    memberNames: new Map(),
    discordUserIds: new Map(),
  };
}
