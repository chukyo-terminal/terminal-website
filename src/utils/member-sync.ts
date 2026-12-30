// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { and, eq, isNotNull, isNull, ne, or } from 'drizzle-orm';

import { usersTable } from '@/db/schema';
import { db } from '@/lib/drizzle';
import { fetchMembers, isLdapConfigured } from '@/lib/ldap';
import { logger } from '@/lib/logger';
import { isCurrentMembershipStatus } from '@/utils/membership';

import type { LdapMember } from '@/lib/ldap';


/**
 * 会員の情報を同期する既定の間隔（秒）。
 */
const DEFAULT_SYNC_INTERVAL = 300;


/**
 * 同期処理の状態（同時に複数の同期を行わないために使用する）。
 */
type SyncRuntime = {
  isRunning: boolean;
  timer: ReturnType<typeof setInterval> | null;
};


/**
 * `globalThis` に同期処理の状態を保存するキー。
 */
const RUNTIME_KEY = Symbol.for('terminal-website.member-sync');


/**
 * 同期処理の状態を返す。
 *
 * @returns 同期処理の状態
 */
function getRuntime(): SyncRuntime {
  const store = globalThis as unknown as Record<symbol, SyncRuntime | undefined>;
  store[RUNTIME_KEY] ??= { isRunning: false, timer: null };
  return store[RUNTIME_KEY];
}


/**
 * 会員の情報を同期する間隔（ms）を環境変数から読み取る。
 *
 * - `LDAP_SYNC_INTERVAL`: 同期する間隔（秒。省略した場合は 300、`0` の場合は定期的に同期しない）
 *
 * @returns 間隔（ms）。`0` の場合は定期的に同期しない
 */
function getMemberSyncInterval(): number {
  const seconds = Number.parseInt(process.env.LDAP_SYNC_INTERVAL ?? '', 10);
  return 1000 * (Number.isSafeInteger(seconds) && seconds >= 0 ? seconds : DEFAULT_SYNC_INTERVAL);
}


/**
 * トランザクション内でクエリを実行するオブジェクト。
 */
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];


/**
 * CU_ID が、ほかのユーザーに使われているかどうかを判定する。
 *
 * @param tx - トランザクション
 * @param cuId - CU_ID
 * @param userId - 判定から除くユーザーのID（新しいユーザーの場合は `null`）
 * @returns 使われている場合は `true`
 */
async function isCuIdUsed(tx: Transaction, cuId: string, userId: number | null): Promise<boolean> {
  const others = await tx
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(and(eq(usersTable.cuId, cuId), userId === null ? undefined : ne(usersTable.id, userId)))
    .limit(1);
  return others.length > 0;
}


/**
 * 会員をユーザーとして登録する。
 *
 * @param tx - トランザクション
 * @param member - LDAP の会員
 * @returns ユーザーID
 */
async function registerMember(tx: Transaction, member: LdapMember): Promise<number> {
  const isDuplicated = member.cuId !== null && await isCuIdUsed(tx, member.cuId, null);
  const [registered] = await tx
    .insert(usersTable)
    .values({
      memberId: member.memberId,
      cuId: isDuplicated ? null : member.cuId,
      name: member.name ?? member.memberId,
      email: member.email,
      membershipStatus: member.membershipStatus,
      twitterUsername: member.twitterUsername,
      githubUsername: member.githubUsername,
      syncedAt: new Date(),
    })
    // 同じ会員が同時にログインした場合は、先に登録されたユーザーを使う
    .onConflictDoNothing({ target: usersTable.memberId })
    .returning({ id: usersTable.id });
  if (registered) {
    if (isDuplicated) {
      logger.warn(`Registered user ${registered.id} without the CU_ID because another user has it.`);
    }
    return registered.id;
  }
  const [existing] = await tx
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.memberId, member.memberId));
  return existing.id;
}


/**
 * LDAP の会員の情報を、対応するユーザーに保存する。
 *
 * ユーザーは会員IDで探す。会員とまだ対応付けていないユーザーは CU_ID で探し、見つかれば会員IDを保存して対応付ける。
 *
 * @param member - LDAP の会員
 * @param options - `shouldRegister` が `true` の場合は、対応するユーザーがいない在籍中の会員をユーザーとして登録する
 * @returns ユーザーID。対応するユーザーがいない場合は `null`
 */
export async function saveMember(
  member: LdapMember,
  options: { shouldRegister?: boolean } = {},
): Promise<number | null> {
  return await db.transaction(async (tx) => {
    const users = await tx
      .select({
        id: usersTable.id,
        memberId: usersTable.memberId,
        cuId: usersTable.cuId,
        name: usersTable.name,
        email: usersTable.email,
        membershipStatus: usersTable.membershipStatus,
        twitterUsername: usersTable.twitterUsername,
        githubUsername: usersTable.githubUsername,
      })
      .from(usersTable)
      .where(or(
        eq(usersTable.memberId, member.memberId),
        member.cuId ? and(isNull(usersTable.memberId), eq(usersTable.cuId, member.cuId)) : undefined,
      ))
      .for('update');
    const user = users.find(({ memberId }) => memberId === member.memberId) ?? users.at(0);
    if (!user) {
      return options.shouldRegister && isCurrentMembershipStatus(member.membershipStatus)
        ? await registerMember(tx, member)
        : null;
    }

    let cuId = member.cuId ?? user.cuId;
    if (cuId !== null && cuId !== user.cuId && await isCuIdUsed(tx, cuId, user.id)) {
      logger.warn(`Kept the CU_ID of user ${user.id} because another user has the new one.`);
      cuId = user.cuId;
    }

    const values = {
      memberId: member.memberId,
      cuId,
      name: member.name ?? user.name,
      email: member.email,
      membershipStatus: member.membershipStatus,
      twitterUsername: member.twitterUsername,
      githubUsername: member.githubUsername,
    };
    const isChanged = Object.entries(values).some(([key, value]) => user[key as keyof typeof values] !== value);
    await tx
      .update(usersTable)
      // 内容が変わらない場合は、更新日時を変えない
      .set({ ...values, syncedAt: new Date(), ...(!isChanged && { updatedAt: usersTable.updatedAt }) })
      .where(eq(usersTable.id, user.id));
    return user.id;
  });
}


/**
 * すべてのユーザーの会員の情報を、LDAP と同期する。
 *
 * 管理画面を利用しない会員の情報を持たないよう、ユーザーの追加は行わない（ログインしたときにだけ追加する）。
 * LDAP からいなくなった会員は、投稿などを残すためユーザーを削除せず、在籍状況と連携したアカウントを `null` にする
 * （管理画面を利用できなくなる）。
 *
 * @throws LDAP から会員を取得できない場合
 */
async function syncMembers(): Promise<void> {
  const members = await fetchMembers();
  if (members.length === 0) {
    // 読み取りの権限がない場合も、エラーではなく0件になる。全員がいなくなったものとして扱わない
    throw new Error('No members are readable in LDAP.');
  }
  const membersById = new Map(members.map((member) => [member.memberId, member]));
  const membersByCuId = Map.groupBy(members, ({ cuId }) => cuId);

  const users = await db
    .select({ id: usersTable.id, memberId: usersTable.memberId, cuId: usersTable.cuId })
    .from(usersTable);
  for (const { id, memberId, cuId } of users) {
    if (memberId === null && cuId === null) {
      // 会員を特定できる情報がない
      continue;
    }
    const candidates = memberId === null ? membersByCuId.get(cuId) ?? [] : [membersById.get(memberId) ?? null];
    if (candidates.length > 1) {
      logger.warn(`User ${id} is not linked because multiple LDAP members have the same CU_ID.`);
      continue;
    }
    const member = candidates.at(0);
    if (member) {
      await saveMember(member);
    } else if (memberId !== null) {
      await db
        .update(usersTable)
        .set({ membershipStatus: null, twitterUsername: null, githubUsername: null })
        .where(and(eq(usersTable.id, id), isNotNull(usersTable.membershipStatus)));
    }
  }
}


/**
 * 会員の情報の同期を1回行う。失敗した場合はログに記録し、次の同期で再試行する。
 *
 * @param runtime - 同期処理の状態
 */
async function syncOnce(runtime: SyncRuntime): Promise<void> {
  if (runtime.isRunning) {
    return;
  }
  runtime.isRunning = true;
  try {
    await syncMembers();
  } catch (e) {
    logger.error({ err: e }, 'Failed to sync members with LDAP');
  } finally {
    runtime.isRunning = false;
  }
}


/**
 * 会員の情報の定期的な同期を開始する（サーバーの起動時に1回だけ呼び出す）。
 *
 * LDAP の接続設定がされていない場合や、間隔が `0` の場合は開始しない。
 */
export function startMemberSync(): void {
  const interval = getMemberSyncInterval();
  const runtime = getRuntime();
  if (interval === 0 || runtime.timer || !isLdapConfigured()) {
    return;
  }
  void syncOnce(runtime);
  runtime.timer = setInterval(() => void syncOnce(runtime), interval);
}
