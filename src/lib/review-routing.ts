// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import {
  findHeadRole, findRole, getDeputyIds, getParentDn, getSiteDepartmentDn, getSiteDepartmentMemberIds, isBureau,
} from '@/lib/organization';
import { REVIEW_STAGES } from '@/utils/review';

import type { Department, Organization, OrganizationRole } from '@/lib/organization';
import type { ReviewOptions, ReviewRoute, ReviewStage, ReviewSubmission } from '@/utils/review';


/**
 * 執行委員会の DN。直下の役職の在任者が執行委員になる。
 */
const EXECUTIVE_COMMITTEE_DN = 'ou=executive-ctte,cn=board,ou=organization';


/**
 * 会長の役職の DN。
 */
const PRESIDENT_DN = `cn=president,${EXECUTIVE_COMMITTEE_DN}`;


/**
 * 法務の役職の DN。
 */
const LEGAL_MANAGER_DN = `cn=legal-manager,${EXECUTIVE_COMMITTEE_DN}`;


/**
 * 運営監査の役職の DN。
 */
const OPERATIONAL_AUDITOR_DN = 'cn=operational-auditor,ou=audit-ctte,cn=board,ou=organization';


/**
 * 承認できる人を決めるために必要な、依頼の情報。
 */
export type ReviewTarget = {
  stage: ReviewStage;
  /** 担当課の DN（組織運営に関する記事の場合は `null`） */
  divisionDn: string | null;
  /** 執筆者の会員ID（会員と対応付いていない場合は `null`） */
  authorId: string | null;
  /** この依頼を既に承認した人の会員ID */
  approverIds: readonly string[];
};


/**
 * 依頼の経路を決めた結果。
 */
export type ReviewPlan =
  | { ok: true; route: ReviewRoute; division: Department | null }
  | { ok: false; error: string };


/**
 * 会員IDの重複と、除外する会員を取り除く。
 *
 * @param ids - 会員ID
 * @param excludedIds - 除外する会員ID
 * @returns 残った会員ID
 */
function excludeIds(ids: readonly string[], excludedIds: readonly (string | null)[]): string[] {
  return [...new Set(ids)].filter((id) => !excludedIds.includes(id));
}


/**
 * 役職の在任者を取得する。
 *
 * @param organization - 組織
 * @param roleDn - 役職の DN
 * @returns 在任者の会員ID（役職が存在しない場合や空席の場合は空の配列）
 */
function getOccupantIds(organization: Organization, roleDn: string): string[] {
  return findRole(organization, roleDn)?.occupantIds ?? [];
}


/**
 * 執行委員の役職（執行委員会の直下の役職）を取得する。
 *
 * @param organization - 組織
 * @returns 役職
 */
function getExecutiveRoles(organization: Organization): OrganizationRole[] {
  return organization.roles.filter((role) => getParentDn(role.dn) === EXECUTIVE_COMMITTEE_DN);
}


/**
 * 担当課として選べる課（局の直下の部署）を取得する。
 *
 * @param organization - 組織
 * @returns 課
 */
function getDivisions(organization: Organization): Department[] {
  return [...organization.departments.values()].filter(({ dn }) => {
    const parentDn = getParentDn(dn);
    // 役員会（部署ではない）の配下の委員会を除く
    return isBureau(parentDn) && organization.departments.has(parentDn);
  });
}


/**
 * 部署の長として承認できる人を取得する。長が空席の場合や、長が承認できない人だけの場合は、その代理が承認する。
 *
 * @param organization - 組織
 * @param departmentDn - 部署の DN
 * @param excludedIds - 承認できない人の会員ID
 * @returns 承認できる人の会員ID
 */
function getHeadReviewerIds(
  organization: Organization,
  departmentDn: string,
  excludedIds: readonly (string | null)[],
): string[] {
  const head = findHeadRole(organization, departmentDn);
  if (!head) {
    return [];
  }
  const occupantIds = excludeIds(head.occupantIds, excludedIds);
  return occupantIds.length > 0 ? occupantIds : excludeIds(getDeputyIds(organization, head.dn), excludedIds);
}


/**
 * 局長・執行委員の段階で承認できる人を取得する。
 *
 * 執筆者自身が局長・執行委員の場合は、その代理だけが承認する。代理がいない場合は、ほかの局長・執行委員が承認する。
 *
 * @param organization - 組織
 * @param authorId - 執筆者の会員ID
 * @param approverIds - 前の段階で承認した人の会員ID（続けて承認することはできない）
 * @returns 承認できる人の会員ID
 */
function getExecutiveReviewerIds(
  organization: Organization,
  authorId: string | null,
  approverIds: readonly string[],
): string[] {
  const roles = [
    ...[...organization.departments.keys()]
      .filter((dn) => isBureau(dn))
      .map((dn) => findHeadRole(organization, dn))
      .filter((role) => role !== undefined),
    ...getExecutiveRoles(organization),
  ];
  const excludedIds = [authorId, ...approverIds];
  const authorRoles = authorId === null ? [] : roles.filter((role) => role.occupantIds.includes(authorId));
  const deputyIds = excludeIds(authorRoles.flatMap((role) => getDeputyIds(organization, role.dn)), excludedIds);
  return deputyIds.length > 0 ? deputyIds : excludeIds(roles.flatMap((role) => role.occupantIds), excludedIds);
}


/**
 * サイト運用部署の段階で承認できる人を取得する。
 *
 * 兼務が多いため、前の段階で承認した人も承認できる。サイト運用部署に執筆者しかいない場合は、上位の部署の長（いなければ代理）が承認する。
 *
 * @param organization - 組織
 * @param authorId - 執筆者の会員ID
 * @returns 承認できる人の会員ID
 */
function getSiteReviewerIds(organization: Organization, authorId: string | null): string[] {
  const memberIds = excludeIds(getSiteDepartmentMemberIds(organization), [authorId]);
  const siteDepartmentDn = getSiteDepartmentDn();
  if (memberIds.length > 0 || siteDepartmentDn === null || !organization.departments.has(siteDepartmentDn)) {
    return memberIds;
  }
  for (let dn = getParentDn(siteDepartmentDn); organization.departments.has(dn); dn = getParentDn(dn)) {
    const headIds = getHeadReviewerIds(organization, dn, [authorId]);
    if (headIds.length > 0) {
      return headIds;
    }
  }
  return [];
}


/**
 * 現在の段階で承認できる人を取得する。執筆者は、どの段階でも自分の記事を承認できない。
 *
 * @param organization - 組織
 * @param target - 依頼
 * @returns 承認できる人の会員ID
 */
export function getReviewerIds(organization: Organization, target: ReviewTarget): string[] {
  const { stage, divisionDn, authorId, approverIds } = target;
  switch (stage) {
    case 'division': {
      return divisionDn === null ? [] : getHeadReviewerIds(organization, divisionDn, [authorId]);
    }
    case 'executive': {
      return getExecutiveReviewerIds(organization, authorId, approverIds);
    }
    case 'governance': {
      return excludeIds(
        [...getOccupantIds(organization, PRESIDENT_DN), ...getOccupantIds(organization, OPERATIONAL_AUDITOR_DN)],
        [authorId],
      );
    }
    case 'site': {
      return getSiteReviewerIds(organization, authorId);
    }
  }
}


/**
 * どの段階でも差し戻せる人（会長・法務と、その代理）を取得する。執筆者は含まない。
 *
 * @param organization - 組織
 * @param authorId - 執筆者の会員ID
 * @returns 差し戻せる人の会員ID
 */
export function getRejecterIds(organization: Organization, authorId: string | null): string[] {
  return excludeIds(
    [PRESIDENT_DN, LEGAL_MANAGER_DN].flatMap((dn) => [
      ...getOccupantIds(organization, dn),
      ...getDeputyIds(organization, dn),
    ]),
    [authorId],
  );
}


/**
 * 組織運営に関する記事として依頼できるかどうかを判定する。
 *
 * 依頼できるのは執行委員だけ。会長の記事は、会長自身が承認することになるため、通常の記事として扱う。
 *
 * @param organization - 組織
 * @param authorId - 執筆者の会員ID
 * @returns 依頼できる場合は `true`
 */
function canBeOrganizational(organization: Organization, authorId: string | null): boolean {
  return authorId !== null
    && getExecutiveRoles(organization).some((role) => role.occupantIds.includes(authorId))
    && !getOccupantIds(organization, PRESIDENT_DN).includes(authorId);
}


/**
 * 依頼の経路を決める。途中の段階で止まらないよう、すべての段階に承認できる人がいることも確かめる。
 *
 * @param organization - 組織
 * @param authorId - 執筆者の会員ID
 * @param submission - 依頼するときに選んだ内容
 * @returns 経路。依頼できない場合は利用者に表示する理由
 */
export function planReview(
  organization: Organization,
  authorId: string | null,
  submission: ReviewSubmission,
): ReviewPlan {
  const { route } = submission;
  let division: Department | null = null;
  if (route === 'organizational') {
    if (!canBeOrganizational(organization, authorId)) {
      return { ok: false, error: '組織運営に関する記事として依頼できるのは、会長以外の執行委員だけです。' };
    }
  } else {
    division = getDivisions(organization).find(({ dn }) => dn === submission.divisionDn) ?? null;
    if (!division) {
      return { ok: false, error: '担当課を選択してください。' };
    }
  }

  const target = { divisionDn: division?.dn ?? null, authorId, approverIds: [] };
  const stages = REVIEW_STAGES[route];
  for (const stage of stages) {
    if (getReviewerIds(organization, { ...target, stage }).length > 0) {
      continue;
    }
    switch (stage) {
      case 'division': {
        return { ok: false, error: `${division?.name}には承認できる課長・代理がいないため、依頼できません。` };
      }
      case 'site': {
        return { ok: false, error: 'サイト運用部署に承認できる人がいないため、依頼できません。' };
      }
      default: {
        return { ok: false, error: '承認できる役員がいないため、依頼できません。' };
      }
    }
  }
  return { ok: true, route, division };
}


/**
 * 依頼するときの選択肢を取得する。
 *
 * @param organization - 組織
 * @param authorId - 執筆者の会員ID
 * @returns 選択肢
 */
export function getReviewOptions(organization: Organization, authorId: string | null): ReviewOptions {
  const divisions = getDivisions(organization).map((division) => ({
    dn: division.dn,
    name: [organization.departments.get(getParentDn(division.dn))?.name, division.name].filter(Boolean).join(' '),
    hasReviewer: getHeadReviewerIds(organization, division.dn, [authorId]).length > 0,
    // 課の配下の班に所属している場合や、役職に就いている場合も、その課の会員とみなす
    isOwn: authorId !== null && (
      [...organization.departments.values()].some(({ dn, memberIds }) => (
        `,${dn}`.endsWith(`,${division.dn}`) && memberIds.includes(authorId)
      ))
      || organization.roles.some(({ dn, occupantIds }) => (
        dn.endsWith(`,${division.dn}`) && occupantIds.includes(authorId)
      ))
    ),
  })).toSorted((a, b) => a.name.localeCompare(b.name, 'ja'));
  return {
    divisions: divisions.map(({ dn, name, hasReviewer }) => ({ dn, name, hasReviewer })),
    defaultDivisionDn: divisions.find(({ isOwn, hasReviewer }) => isOwn && hasReviewer)?.dn ?? null,
    canBeOrganizational: canBeOrganizational(organization, authorId),
  };
}
