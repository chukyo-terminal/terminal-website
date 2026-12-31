// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createOrganization, DEPARTMENTS, ROLES } from './organization.fixture';
import { getRejecterIds, getReviewerIds, getReviewOptions, planReview } from './review-routing';

import type { ReviewTarget } from './review-routing';


const { system, design, press, dev, executive } = DEPARTMENTS;


/**
 * 承認できる人を、名前の順に並べて返す。
 *
 * @param target - 依頼のうち、既定値から変える項目
 * @param organization - 組織
 * @returns 会員ID
 */
const findReviewers = (
  target: Pick<ReviewTarget, 'stage'> & Partial<ReviewTarget>,
  organization = createOrganization(),
): string[] => getReviewerIds(organization, {
  divisionDn: system, authorId: 'system-member', approverIds: [], ...target,
}).toSorted((a, b) => a.localeCompare(b));


beforeEach(() => {
  vi.stubEnv('LDAP_SITE_DEPARTMENT', DEPARTMENTS.site);
});


describe('課長の段階', () => {
  it('担当課の課長が承認する', () => {
    expect(findReviewers({ stage: 'division' })).toEqual(['system-chief']);
  });

  it('課長が空席の場合や、課長が執筆者の場合は、代理が承認する', () => {
    expect(findReviewers({ stage: 'division', divisionDn: design })).toEqual(['design-deputy']);
    expect(findReviewers({ stage: 'division', authorId: 'system-chief' })).toEqual(['system-deputy']);
  });

  it('副課長が執筆者の場合も、課長が承認する', () => {
    expect(findReviewers({ stage: 'division', authorId: 'system-deputy' })).toEqual(['system-chief']);
  });

  it('執筆者しか承認できる人がいない場合や、役職がない場合は、だれも承認できない', () => {
    const organization = createOrganization({ occupants: { systemDeputy: ['system-chief'] } });

    expect(findReviewers({ stage: 'division', authorId: 'system-chief' }, organization)).toEqual([]);
    expect(findReviewers({ stage: 'division', divisionDn: press })).toEqual([]);
    expect(findReviewers({ stage: 'division', divisionDn: null })).toEqual([]);
  });
});


describe('局長・執行委員の段階', () => {
  it('すべての局長と執行委員が承認できる（監査委員会は含まない）', () => {
    expect(findReviewers({ stage: 'executive' }))
      .toEqual(['dev-director', 'legal', 'pr-director', 'president', 'vice-president']);
  });

  it('前の段階で承認した人は、続けて承認できない', () => {
    const organization = createOrganization({ occupants: { systemChief: ['dev-director'] } });

    expect(findReviewers({ stage: 'executive', approverIds: ['dev-director'] }, organization))
      .not.toContain('dev-director');
  });

  it('執筆者が局長・執行委員の場合は、その代理だけが承認する', () => {
    expect(findReviewers({ stage: 'executive', authorId: 'dev-director' })).toEqual(['dev-deputy']);
    expect(findReviewers({ stage: 'executive', authorId: 'president' })).toEqual(['vice-president']);
  });

  it('代理がいない場合や、代理が前の段階で承認した場合は、ほかの局長・執行委員が承認する', () => {
    expect(findReviewers({ stage: 'executive', authorId: 'pr-director' }))
      .toEqual(['dev-director', 'legal', 'president', 'vice-president']);
    expect(findReviewers({ stage: 'executive', authorId: 'dev-director', approverIds: ['dev-deputy'] }))
      .toEqual(['legal', 'pr-director', 'president', 'vice-president']);
  });
});


describe('会長・運営監査の段階', () => {
  it('会長と運営監査が承認できる', () => {
    expect(findReviewers({ stage: 'governance', authorId: 'legal' })).toEqual(['auditor', 'president']);
  });

  it('兼務している執筆者は、自分の記事を承認できない', () => {
    const organization = createOrganization({ occupants: { auditor: ['legal'] } });

    expect(findReviewers({ stage: 'governance', authorId: 'legal' }, organization)).toEqual(['president']);
  });
});


describe('サイト運用部署の段階', () => {
  it('サイト運用部署の会員が、前の段階で承認していても承認できる', () => {
    expect(findReviewers({ stage: 'site', approverIds: ['site-a'] })).toEqual(['site-a', 'site-b']);
  });

  it('執筆者は承認できない', () => {
    expect(findReviewers({ stage: 'site', authorId: 'site-a' })).toEqual(['site-b']);
  });

  it('執筆者しかいない場合は、上位の部署の長が承認し、長が空席なら代理が承認する', () => {
    const members = { site: ['site-a'] };

    expect(findReviewers({ stage: 'site', authorId: 'site-a' }, createOrganization({ members })))
      .toEqual(['dev-director']);
    expect(findReviewers(
      { stage: 'site', authorId: 'site-a' },
      createOrganization({ members, occupants: { devDirector: [] } }),
    )).toEqual(['dev-deputy']);
  });

  it('サイト運用部署が設定されていなければ、だれも承認できない', () => {
    vi.stubEnv('LDAP_SITE_DEPARTMENT', undefined);

    expect(findReviewers({ stage: 'site' })).toEqual([]);
  });
});


describe('getRejecterIds', () => {
  it('会長・法務と、その代理が差し戻せる', () => {
    expect(getRejecterIds(createOrganization(), 'system-member').toSorted((a, b) => a.localeCompare(b)))
      .toEqual(['legal', 'president', 'vice-president']);
  });

  it('執筆者は含まない', () => {
    expect(getRejecterIds(createOrganization(), 'president').toSorted((a, b) => a.localeCompare(b)))
      .toEqual(['legal', 'vice-president']);
  });
});


describe('planReview', () => {
  it('通常の記事は、選んだ課を担当課にする', () => {
    expect(planReview(createOrganization(), 'system-member', { route: 'ordinary', divisionDn: system }))
      .toMatchObject({ ok: true, route: 'ordinary', division: { name: 'システム課' } });
  });

  it.each([null, dev, executive, DEPARTMENTS.web, 'ou=unknown,ou=dev,ou=organization'])(
    '課ではない部署は、担当課にできない: %s',
    (divisionDn) => {
      expect(planReview(createOrganization(), 'system-member', { route: 'ordinary', divisionDn }))
        .toEqual({ ok: false, error: '担当課を選択してください。' });
    },
  );

  it('組織運営に関する記事を依頼できるのは、会長以外の執行委員だけ', () => {
    const submission = { route: 'organizational', divisionDn: null } as const;

    expect(planReview(createOrganization(), 'legal', submission))
      .toEqual({ ok: true, route: 'organizational', division: null });
    for (const authorId of ['president', 'auditor', 'dev-director', 'system-member', null]) {
      expect(planReview(createOrganization(), authorId, submission))
        .toEqual({ ok: false, error: '組織運営に関する記事として依頼できるのは、会長以外の執行委員だけです。' });
    }
  });

  it('途中の段階に承認できる人がいない場合は、依頼できない理由を返す', () => {
    const withoutExecutives = createOrganization({
      occupants: { president: [], vicePresident: [], legal: [], devDirector: [], prDirector: [] },
    });
    const withoutSiteReviewers = createOrganization({
      members: { site: [] }, occupants: { devDirector: [], devDeputy: [] },
    });

    expect(planReview(createOrganization(), 'system-member', { route: 'ordinary', divisionDn: press }))
      .toEqual({ ok: false, error: '取材課には承認できる課長・代理がいないため、依頼できません。' });
    expect(planReview(withoutExecutives, 'system-member', { route: 'ordinary', divisionDn: system }))
      .toEqual({ ok: false, error: '承認できる役員がいないため、依頼できません。' });
    expect(planReview(withoutSiteReviewers, 'system-member', { route: 'ordinary', divisionDn: system }))
      .toEqual({ ok: false, error: 'サイト運用部署に承認できる人がいないため、依頼できません。' });
  });
});


describe('getReviewOptions', () => {
  it('課を、局の名前を付けて、承認できる人がいるかどうかと共に返す', () => {
    const { divisions } = getReviewOptions(createOrganization(), 'system-member');

    expect(new Map(divisions.map(({ name, hasReviewer }) => [name, hasReviewer]))).toEqual(new Map([
      ['開発局 サイト課', false], ['開発局 システム課', true], ['広報局 デザイン課', true], ['広報局 取材課', false],
    ]));
  });

  it.each([
    ['課の会員', 'system-member', system],
    ['課の配下の班の会員', 'web-member', system],
    ['課の役職の在任者', 'design-deputy', null], // 自分のほかに承認できる人がいない
    ['班の役職の在任者', 'web-leader', system],
    ['承認できる人がいない課の会員', 'site-a', null],
    ['どの課にも所属していない会員', 'auditor', null],
    ['会員と対応付いていないユーザー', null, null],
  ])('最初に選んでおく課: %s', (_name, authorId, expected) => {
    expect(getReviewOptions(createOrganization(), authorId).defaultDivisionDn).toBe(expected);
  });

  it('組織運営に関する記事として依頼できるかどうかを返す', () => {
    expect(getReviewOptions(createOrganization(), 'legal').canBeOrganizational).toBe(true);
    expect(getReviewOptions(createOrganization(), 'president').canBeOrganizational).toBe(false);
  });
});


describe('役職の兼務', () => {
  it('執筆者は、どの段階でも自分の記事を承認できない', () => {
    // 執筆者が、すべての役職とサイト運用部署を兼務している
    const occupants = Object.fromEntries(Object.keys(ROLES).map((key) => [key, ['author', 'other']]));
    const organization = createOrganization({ occupants, members: { site: ['author', 'other'] } });

    for (const stage of ['division', 'executive', 'governance', 'site'] as const) {
      expect(findReviewers({ stage, authorId: 'author' }, organization)).toEqual(['other']);
    }
  });
});
