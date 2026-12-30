// SPDX-FileCopyrightText: 2025-2026 KATO Hayate <dev@hayatek.jp>

import Link from 'next/link';

import { Plus } from 'lucide-react';

import AttentionSection from './_components/attention-section';
import WritingSection from './_components/writing-section';
import {
  selectContactsToReply, selectOverduePosts, selectUnpublishedPosts, selectUnrepliedPosts,
} from './_lib/dashboard-queries';
import { isMailSyncFailing } from './contact/_lib/contact';
import { ORGANIZATION_ERROR, isAdministrator, requirePermission } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { loadOrganization } from '@/lib/organization';
import { PRIMARY_BUTTON_CLASS_NAME } from '@/styles/class-names';
import { selectMailSyncStatus } from '@/utils/contact-mail-sync';
import { selectActiveReviews } from '@/utils/post-review';

import type { JSX } from 'react';

export const dynamic = 'force-dynamic';


/**
 * サイト管理ページを生成する。ログインしているユーザーが対応するものと、執筆中の記事を表示する。
 *
 * @returns 生成されたサイト管理ページの要素
 */
export default async function ControlPage(): Promise<JSX.Element> {
  const account = await requirePermission('member');
  // 管理者向けのページは、組織の情報を読み込めないとこのページに転送されるため、理由を表示する
  const organization = await loadOrganization().catch((e: unknown) => {
    logger.error({ err: e }, 'Failed to load organization from LDAP');
    return null;
  });
  const isAdmin = organization !== null && await isAdministrator(account);
  const now = new Date();
  const [posts, overduePosts, reviews, contacts, unrepliedPosts, mailSyncStatus] = await Promise.all([
    selectUnpublishedPosts(account.id),
    selectOverduePosts(now, isAdmin ? undefined : account.id),
    organization ? selectActiveReviews(account.memberId, organization) : [],
    isAdmin ? selectContactsToReply(account.id) : [],
    isAdmin ? selectUnrepliedPosts() : [],
    isAdmin ? selectMailSyncStatus() : null,
  ]);

  const rejectedPosts = posts.filter(({ review }) => review?.status === 'rejected');
  const approvedPosts = posts.filter(({ review, scheduledPublishAt }) => (
    review?.status === 'approved' && scheduledPublishAt === null
  ));
  const attentionPostIds = new Set([...rejectedPosts, ...approvedPosts, ...overduePosts].map(({ id }) => id));

  return (
    <div className="mx-auto flex flex-col gap-10 px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl">サイト管理</h1>
        <Link href="/admin/control/posts/new" className={`${PRIMARY_BUTTON_CLASS_NAME} text-sm`}>
          <Plus className="h-4 w-4" aria-hidden />
          新規投稿
        </Link>
      </div>
      {!organization && <p role="alert" className="text-red-300">{ORGANIZATION_ERROR}</p>}
      <AttentionSection
        items={{
          reviews: reviews.filter(({ canApprove }) => canApprove),
          rejectedPosts,
          approvedPosts,
          overduePosts,
          contacts,
          unrepliedPosts,
          mailSyncError: mailSyncStatus && isMailSyncFailing(mailSyncStatus) ? mailSyncStatus.lastError : null,
        }}
        isComplete={organization !== null}
        now={now}
      />
      <WritingSection posts={posts.filter(({ id }) => !attentionPostIds.has(id))} userId={account.id} now={now} />
    </div>
  );
}
