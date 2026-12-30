// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

/**
 * 在籍中とみなす在籍状況（活動会員・休眠会員・制限会員）。cut-auth がログインを許可する条件と同じ。
 */
export const CURRENT_MEMBERSHIP_STATUSES = ['active', 'inactive', 'restricted'];


/**
 * 在籍中とみなす在籍状況かどうかを判定する。
 *
 * @param status - 在籍状況（`cutMembershipStatus`。小文字）
 * @returns 在籍中の場合は `true`
 */
export function isCurrentMembershipStatus(status: string | null): boolean {
  return status !== null && CURRENT_MEMBERSHIP_STATUSES.includes(status);
}
