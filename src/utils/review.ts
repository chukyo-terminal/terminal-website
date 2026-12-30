// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

/**
 * レビューの経路。
 *
 * - `ordinary`: 通常の記事
 * - `organizational`: 組織運営に関する記事
 */
export type ReviewRoute = 'ordinary' | 'organizational';


/**
 * レビューの段階。
 *
 * - `division`: 担当課の課長
 * - `executive`: 局長・執行委員のいずれか1名
 * - `governance`: 会長・運営監査のいずれか1名
 * - `site`: サイト運用部署のいずれか1名
 */
export type ReviewStage = 'division' | 'executive' | 'governance' | 'site';


/**
 * レビューの状態。
 *
 * - `pending`: 審査中
 * - `approved`: すべての段階で承認された
 * - `rejected`: 差し戻された
 * - `withdrawn`: 依頼が取り下げられた
 * - `invalidated`: 依頼した後に内容が変更された
 */
export type ReviewStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn' | 'invalidated';


/**
 * レビューで行った操作。`commented` は承認に影響しない。
 */
export type ReviewAction = 'approved' | 'rejected' | 'commented';


/**
 * 経路ごとの、承認の順番。
 */
export const REVIEW_STAGES: Readonly<Record<ReviewRoute, readonly ReviewStage[]>> = {
  ordinary: ['division', 'executive', 'site'],
  organizational: ['governance', 'site'],
};


/**
 * 段階の表示名（承認する人）。
 */
export const REVIEW_STAGE_LABELS: Readonly<Record<ReviewStage, string>> = {
  division: '課長',
  executive: '局長・執行委員',
  governance: '会長・運営監査',
  site: 'サイト運用部署',
};


/**
 * 状態ごとのバッジの表示名と配色。
 */
export const REVIEW_STATUS_BADGES: Readonly<Record<ReviewStatus, { label: string; className: string }>> = {
  pending: { label: '審査中', className: 'border-amber-500/60 text-amber-200' },
  approved: { label: '承認済み', className: 'border-emerald-500/60 text-emerald-300' },
  rejected: { label: '差し戻し', className: 'border-red-500/60 text-red-300' },
  withdrawn: { label: '取り下げ', className: 'border-gray-500 text-gray-300' },
  invalidated: { label: '変更により無効', className: 'border-gray-500 text-gray-300' },
};


/**
 * 操作の表示名。
 */
export const REVIEW_ACTION_LABELS: Readonly<Record<ReviewAction, string>> = {
  approved: '承認',
  rejected: '差し戻し',
  commented: 'コメント',
};


/**
 * レビューのコメントの最大文字数。
 */
export const MAX_REVIEW_COMMENT_LENGTH = 2000;


/**
 * 依頼するときに選ぶ内容。
 */
export type ReviewSubmission = {
  route: ReviewRoute;
  /** 担当課の DN（通常の記事でのみ必要） */
  divisionDn: string | null;
};


/**
 * 依頼するときの選択肢。
 */
export type ReviewOptions = {
  divisions: {
    dn: string;
    /** 局の名前を含む名前 */
    name: string;
    /** 承認できる人がいるかどうか */
    hasReviewer: boolean;
  }[];
  /** 執筆者が所属する課の DN（最初に選んでおく課。ない場合は `null`） */
  defaultDivisionDn: string | null;
  /** 組織運営に関する記事として依頼できるかどうか */
  canBeOrganizational: boolean;
};


/**
 * 記事の編集画面に表示するレビューの状況。
 */
export type ReviewSummary = {
  id: number;
  route: ReviewRoute;
  stage: ReviewStage;
  status: ReviewStatus;
  /** 担当課の名前（組織運営に関する記事の場合は `null`） */
  divisionName: string | null;
  /** 差し戻した人とコメント（差し戻されていない場合は `null`） */
  rejection: { userName: string; comment: string } | null;
};


/**
 * 内容を変更すると無効になるレビュー（審査中か承認済み）かどうかを判定する。
 *
 * @param status - レビューの状態
 * @returns 審査中か承認済みの場合は `true`
 */
export function isActiveReviewStatus(status: ReviewStatus): boolean {
  return status === 'pending' || status === 'approved';
}
