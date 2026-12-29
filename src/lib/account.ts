import { and, eq, inArray, isNotNull } from 'drizzle-orm';

import { sudoersTable, usersTable } from '@/db/schema';
import { db } from '@/lib/drizzle';
import { findMemberByPrincipal } from '@/lib/ldap';
import { saveMember } from '@/utils/member-sync';
import { CURRENT_MEMBERSHIP_STATUSES } from '@/utils/membership';


/**
 * 管理画面を利用できるユーザー。
 */
export type Account = {
  id: number;
  /** LDAP の会員ID */
  memberId: string | null;
  name: string;
  /** 上級管理者であるかどうか */
  isSudoer: boolean;
};


/**
 * 管理画面を利用できるユーザーを取得する。
 *
 * 管理画面を利用できるかどうかは、必ずこの関数で判定する。利用できるのは、在籍中で、このサイトで無効にされていないユーザーのみ。
 *
 * @param userId - ユーザーID
 * @returns ユーザー。存在しない場合や、管理画面を利用できない場合は `null`
 */
export async function findAccount(userId: number): Promise<Account | null> {
  const [account] = await db
    .select({
      id: usersTable.id,
      memberId: usersTable.memberId,
      name: usersTable.name,
      isSudoer: isNotNull(sudoersTable.id).mapWith(Boolean),
    })
    .from(usersTable)
    .leftJoin(sudoersTable, eq(sudoersTable.id, usersTable.id))
    .where(and(
      eq(usersTable.id, userId),
      eq(usersTable.isActive, true),
      inArray(usersTable.membershipStatus, CURRENT_MEMBERSHIP_STATUSES),
    ))
    .limit(1);
  return account ?? null;
}


/**
 * Kerberos でログインした会員の情報を LDAP から取得して保存し、管理画面を利用できるユーザーを返す。
 *
 * 初めてログインした在籍中の会員は、ユーザーとして登録する。
 *
 * @param principal - 検証したチケットの principal
 * @returns ユーザー。会員が見つからない場合や、管理画面を利用できない場合は `null`
 * @throws LDAP から取得できない場合
 */
export async function findAccountByPrincipal(principal: string): Promise<Account | null> {
  const member = await findMemberByPrincipal(principal);
  const userId = member && await saveMember(member, { shouldRegister: true });
  return userId === null ? null : await findAccount(userId);
}
