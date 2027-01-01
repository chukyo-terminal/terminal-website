// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

import { and, asc, count, eq } from 'drizzle-orm';

import Editor from './_components/editor';
import PostViewer from './_components/post-viewer';
import { PostActionError, findSlugConflict, selectPostTags, syncPostTags, toErrorMessage } from './_lib/post-actions';
import { PostFormSchema, isSameTags, normalizeDescription } from './_lib/post-form';
import { checkPostPermission } from './_lib/post-permission';
import { db } from '@/lib/drizzle';
import {
  postContentsTable, postShareLinksTable, postTagsTable, postsTable, tagsTable, usersTable,
} from '@/db/schema';
import { checkPermission, requirePermission, shouldShowAdminFeatures } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { loadOrganization } from '@/lib/organization';
import { getReviewOptions } from '@/lib/review-routing';
import { selectManagedImages } from '@/utils/image-queries';
import { saveUploadedImage } from '@/utils/image-upload';
import { selectCommentCounts } from '@/utils/post-feedback-queries';
import { announcePostPublication } from '@/utils/post-announcement';
import {
  ReviewRequiredError, getFirstPublishedAt, isVersionApproved, lockPost, publishPostVersion, selectLatestPostContent,
} from '@/utils/post-publish';
import {
  PostReviewError, invalidateReview, requestReview, selectReviewSummary, withdrawReview,
} from '@/utils/post-review';
import { isShareLinkDuration } from '@/utils/post-share';
import { selectActiveShareLink } from '@/utils/post-share-queries';
import { selectPostVersions } from '@/utils/post-version-queries';
import { getTwitterConnection } from '@/utils/twitter-connection';
import { getFiscalYear } from '@/utils/date';

import { getPostStatus } from '../_lib/post-status';

import type { JSX } from 'react';
import type { PostFormValues, PublishResult, SaveResult } from './_lib/post-form';
import type { ImageInfo, ManagedImage } from '@/utils/images';
import type { PublishedPost } from '@/utils/post-notification';
import type { ShareLink, ShareLinkDuration } from '@/utils/post-share';
import type { PostVersion } from '@/utils/post-versions';
import type { ReviewOptions, ReviewSubmission } from '@/utils/review';
import type { ActionResult } from '@/types';

export const dynamic = 'force-dynamic';


/**
 * 公開予約の日時として指定できる、現在時刻からの最短の時間（ms）。
 */
const MIN_SCHEDULE_DELAY = 60 * 1000;


/**
 * レビューを依頼するときの選択肢を読み込む。
 *
 * @param authorId - 執筆者の会員ID
 * @returns 選択肢。組織の情報を読み込めない場合は `null`
 */
async function loadReviewOptions(authorId: string | null): Promise<ReviewOptions | null> {
  try {
    return getReviewOptions(await loadOrganization(), authorId);
  } catch (e) {
    logger.error({ err: e }, 'Failed to load organization from LDAP');
    return null;
  }
}


export default async function PostEditPage({ params }: { params: Promise<{ postId: string }> }): Promise<JSX.Element> {
  const account = await requirePermission('member');
  const { postId: postIdParameter } = await params;
  const postId = Number(postIdParameter);
  const isValidPostId = /^\d+$/.test(postIdParameter) && Number.isSafeInteger(postId);

  const post = isValidPostId
    ? await db
      .select({
        slug: postsTable.slug,
        isPrivate: postsTable.isPrivate,
        authorId: postsTable.authorId,
        authorMemberId: usersTable.memberId,
        authorName: usersTable.name,
        authorDisplayName: usersTable.displayName,
        authorTwitterUsername: usersTable.twitterUsername,
      })
      .from(postsTable)
      .innerJoin(usersTable, eq(postsTable.authorId, usersTable.id))
      .where(eq(postsTable.id, postId))
      .limit(1)
      .then((result) => result.at(0))
    : undefined;
  const latestContent = post ? await selectLatestPostContent(db, postId) : undefined;

  if (!post || !latestContent) {
    return (
      <div className="mx-auto px-4 py-12">
        <h1 className="text-2xl">投稿編集</h1>
        <p>投稿が見つかりませんでした。</p>
      </div>
    );
  }

  const [isAdmin, firstPublishedAt, postTags, review] = await Promise.all([
    shouldShowAdminFeatures(),
    getFirstPublishedAt(db, postId),
    selectPostTags(db, postId),
    latestContent.publishedAt ? null : selectReviewSummary(postId, latestContent.identifier),
  ]);
  const status = getPostStatus(latestContent.publishedAt, firstPublishedAt);
  const author = post.authorDisplayName || post.authorName;
  const initialValues: PostFormValues = {
    title: latestContent.title,
    description: latestContent.description,
    slug: post.slug,
    isPrivate: post.isPrivate,
    tags: postTags,
    content: latestContent.content,
  };

  if (!isAdmin && post.authorId !== account.id) {
    return (
      <div className="mx-auto px-4 py-12">
        <PostViewer
          values={initialValues}
          author={author}
          status={status}
          firstPublishedAt={firstPublishedAt}
          scheduledPublishAt={latestContent.scheduledPublishAt}
          review={review}
        />
      </div>
    );
  }

  const [availableTags, commentCounts, shareLink, reviewOptions, twitterConnection] = await Promise.all([
    db
      .select({ name: tagsTable.name, slug: tagsTable.slug, postCount: count(postTagsTable.postId) })
      .from(tagsTable)
      .leftJoin(postTagsTable, eq(tagsTable.id, postTagsTable.tagId))
      .groupBy(tagsTable.id)
      .orderBy(asc(tagsTable.name)),
    isAdmin ? selectCommentCounts(postId).then((result) => result.at(0)) : undefined,
    isAdmin && !latestContent.publishedAt ? selectActiveShareLink(postId, latestContent.identifier) : null,
    loadReviewOptions(post.authorMemberId),
    getTwitterConnection(),
  ]);

  async function handleSave(values: PostFormValues): Promise<SaveResult> {
    'use server';
    const permission = await checkPostPermission(postId);
    if (!permission.ok) {
      return permission;
    }
    const parsed = PostFormSchema.safeParse(values);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? '入力内容が正しくありません。' };
    }
    const data = { ...parsed.data, description: normalizeDescription(parsed.data.description) };
    try {
      return await db.transaction(async (tx): Promise<SaveResult> => {
        const currentPost = await lockPost(tx, postId);
        // 画面を開いた後に別の画面で保存・公開されている可能性があるため、保存時点の最新の版を取得する
        const latest = await selectLatestPostContent(tx, postId);
        if (!currentPost || !latest) {
          return { ok: false, error: '投稿が見つかりませんでした。' };
        }

        // スラッグ・非公開設定・タグは版ごとではなく記事ごとに管理しているため、公開済みの記事では、保存時点で公開ページにも反映される
        const isSettingsChanged = currentPost.slug !== data.slug
          || currentPost.isPrivate !== data.isPrivate
          || !isSameTags(await selectPostTags(tx, postId), data.tags);
        if (isSettingsChanged && !permission.isAdmin && await getFirstPublishedAt(tx, postId)) {
          return {
            ok: false,
            error: '公開済みの記事のスラッグ・非公開設定・タグは、管理者だけが変更できます。画面を再読み込みしてください。',
          };
        }

        const slugConflict = currentPost.slug === data.slug
          ? null
          : await findSlugConflict(tx, data.slug, currentPost);
        if (slugConflict) {
          return { ok: false, error: slugConflict };
        }

        const isContentChanged = latest.title !== data.title
          || latest.description !== data.description
          || latest.content !== data.content;
        if (isContentChanged && latest.publishedAt) {
          // 公開済みの版は書き換えず、新しい版（下書き）として追加する
          await tx
            .insert(postContentsTable)
            .values({
              postId,
              title: data.title,
              description: data.description,
              content: data.content,
            });
        } else if (isContentChanged) {
          await tx
            .update(postContentsTable)
            .set({
              title: data.title,
              description: data.description,
              content: data.content,
            })
            .where(and(eq(postContentsTable.postId, postId), eq(postContentsTable.identifier, latest.identifier)));
        }

        // 公開前の内容が変わった場合は、レビューの依頼（承認を含む）を無効にし、公開予約も取り消す。
        // 管理者は公開後も設定を変更できるため、管理者による設定だけの変更では無効にしない
        const isUnpublishedVersionChanged = !latest.publishedAt
          && (isContentChanged || (isSettingsChanged && !permission.isAdmin));
        const isReviewInvalidated =
          isUnpublishedVersionChanged && await invalidateReview(tx, postId, latest.identifier);
        const isScheduleCanceled = isUnpublishedVersionChanged && latest.scheduledPublishAt !== null;
        if (isScheduleCanceled) {
          await tx
            .update(postContentsTable)
            .set({ scheduledPublishAt: null })
            .where(and(eq(postContentsTable.postId, postId), eq(postContentsTable.identifier, latest.identifier)));
        }

        if (isSettingsChanged) {
          await tx
            .update(postsTable)
            .set({ slug: data.slug, isPrivate: data.isPrivate })
            .where(eq(postsTable.id, postId));
          await syncPostTags(tx, postId, data.tags);
        }

        return { ok: true, savedAt: new Date(), isScheduleCanceled, isReviewInvalidated };
      });
    } catch (e) {
      if (!(e instanceof PostActionError)) {
        logger.error({ err: e }, 'Failed to save post');
      }
      return { ok: false, error: toErrorMessage(e, '保存に失敗しました。') };
    }
  }

  async function handlePublish(): Promise<PublishResult> {
    'use server';
    const permission = await checkPostPermission(postId);
    if (!permission.ok) {
      return permission;
    }
    try {
      let announcement: PublishedPost | null = null;
      const result = await db.transaction(async (tx): Promise<PublishResult> => {
        const currentPost = await lockPost(tx, postId);
        const latest = await selectLatestPostContent(tx, postId);
        if (!currentPost || !latest) {
          return { ok: false, error: '投稿が見つかりませんでした。' };
        }
        if (latest.publishedAt) {
          return { ok: false, error: '公開されていない変更はありません。' };
        }

        // 公開予約がある場合も、今すぐ公開することで予約は解除される
        const publication = await publishPostVersion(tx, postId, latest.identifier, new Date());
        announcement = publication.announcement;
        return {
          ok: true,
          year: publication.year,
          slug: currentPost.slug,
          title: latest.title,
          description: latest.description,
          isFirstPublication: publication.isFirstPublication,
          tweetResult: 'skipped',
        };
      });
      // 公開が確定してから告知する
      return result.ok && announcement
        ? { ...result, tweetResult: await announcePostPublication(announcement) }
        : result;
    } catch (e) {
      if (!(e instanceof PostActionError || e instanceof ReviewRequiredError)) {
        logger.error({ err: e }, 'Failed to publish post');
      }
      return { ok: false, error: toErrorMessage(e, '公開に失敗しました。') };
    }
  }

  async function handleSchedule(scheduledAtText: string): Promise<ActionResult<Date>> {
    'use server';
    const permission = await checkPostPermission(postId);
    if (!permission.ok) {
      return permission;
    }
    const scheduledAt = new Date(scheduledAtText);
    if (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() < Date.now() + MIN_SCHEDULE_DELAY) {
      return { ok: false, error: '公開予約は1分以上先の日時を指定してください。' };
    }
    try {
      return await db.transaction(async (tx): Promise<ActionResult<Date>> => {
        await lockPost(tx, postId);
        const latest = await selectLatestPostContent(tx, postId);
        if (!latest) {
          return { ok: false, error: '投稿が見つかりませんでした。' };
        }
        if (latest.publishedAt) {
          return { ok: false, error: '公開されていない変更がないため、予約できません。' };
        }
        if (!(await isVersionApproved(tx, postId, latest.identifier))) {
          throw new ReviewRequiredError();
        }
        await tx
          .update(postContentsTable)
          .set({ scheduledPublishAt: scheduledAt })
          .where(and(eq(postContentsTable.postId, postId), eq(postContentsTable.identifier, latest.identifier)));
        return { ok: true, data: scheduledAt };
      });
    } catch (e) {
      if (!(e instanceof ReviewRequiredError)) {
        logger.error({ err: e }, 'Failed to schedule post');
      }
      return { ok: false, error: toErrorMessage(e, '公開を予約できませんでした。') };
    }
  }

  async function handleCancelSchedule(): Promise<ActionResult> {
    'use server';
    const permission = await checkPostPermission(postId);
    if (!permission.ok) {
      return permission;
    }
    try {
      return await db.transaction(async (tx): Promise<ActionResult> => {
        await lockPost(tx, postId);
        const latest = await selectLatestPostContent(tx, postId);
        if (!latest) {
          return { ok: false, error: '投稿が見つかりませんでした。' };
        }
        if (latest.publishedAt) {
          return { ok: false, error: '予約の日時を過ぎたため、既に公開されています。' };
        }
        if (latest.scheduledPublishAt !== null) {
          await tx
            .update(postContentsTable)
            .set({ scheduledPublishAt: null })
            .where(and(eq(postContentsTable.postId, postId), eq(postContentsTable.identifier, latest.identifier)));
        }
        return { ok: true };
      });
    } catch (e) {
      logger.error({ err: e }, 'Failed to cancel scheduled post');
      return { ok: false, error: '予約を取り消せませんでした。' };
    }
  }

  async function handleRequestReview(submission: ReviewSubmission): Promise<ActionResult> {
    'use server';
    const permission = await checkPostPermission(postId);
    if (!permission.ok) {
      return permission;
    }
    if (submission.route !== 'ordinary' && submission.route !== 'organizational') {
      return { ok: false, error: '入力内容が正しくありません。' };
    }
    try {
      await requestReview(postId, permission.account, submission);
      return { ok: true };
    } catch (e) {
      if (e instanceof PostReviewError) {
        return { ok: false, error: e.message };
      }
      logger.error({ err: e }, 'Failed to request review');
      return { ok: false, error: 'レビューを依頼できませんでした。' };
    }
  }

  async function handleWithdrawReview(): Promise<ActionResult> {
    'use server';
    const permission = await checkPostPermission(postId);
    if (!permission.ok) {
      return permission;
    }
    try {
      await withdrawReview(postId);
      return { ok: true };
    } catch (e) {
      if (e instanceof PostReviewError) {
        return { ok: false, error: e.message };
      }
      logger.error({ err: e }, 'Failed to withdraw review');
      return { ok: false, error: '依頼を取り下げられませんでした。' };
    }
  }

  async function handleCreateShareLink(days: ShareLinkDuration): Promise<ActionResult<ShareLink>> {
    'use server';
    const permissionError = await checkPermission('admin');
    if (permissionError) {
      return { ok: false, error: permissionError };
    }
    if (!isShareLinkDuration(days)) {
      return { ok: false, error: '有効期間が正しくありません。' };
    }
    try {
      return await db.transaction(async (tx): Promise<ActionResult<ShareLink>> => {
        // 同時に発行されても先に発行したリンクが無効にならないよう、ロックしてから確認する
        const currentPost = await lockPost(tx, postId);
        const latest = await selectLatestPostContent(tx, postId);
        if (!currentPost || !latest) {
          return { ok: false, error: '投稿が見つかりませんでした。' };
        }
        if (latest.publishedAt) {
          return { ok: false, error: '公開されていない変更がないため、共有できません。' };
        }
        if (currentPost.isPrivate) {
          return { ok: false, error: '非公開に設定した記事は共有できません。' };
        }
        const activeLink = await selectActiveShareLink(postId, latest.identifier, tx);
        if (activeLink) {
          return { ok: true, data: activeLink };
        }
        // 有効期限が過ぎたリンクが残っている場合は、新しいトークンで置き換える
        const link = {
          token: crypto.randomUUID(),
          expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
          createdAt: new Date(),
        };
        await tx
          .insert(postShareLinksTable)
          .values({ postId, postIdentifier: latest.identifier, ...link })
          .onConflictDoUpdate({
            target: [postShareLinksTable.postId, postShareLinksTable.postIdentifier],
            set: link,
          });
        return { ok: true, data: { token: link.token, expiresAt: link.expiresAt } };
      });
    } catch (e) {
      logger.error({ err: e }, 'Failed to create share link');
      return { ok: false, error: '共有リンクを発行できませんでした。' };
    }
  }

  async function handleRevokeShareLink(): Promise<ActionResult> {
    'use server';
    const permissionError = await checkPermission('admin');
    if (permissionError) {
      return { ok: false, error: permissionError };
    }
    try {
      return await db.transaction(async (tx): Promise<ActionResult> => {
        await lockPost(tx, postId);
        const latest = await selectLatestPostContent(tx, postId);
        if (!latest) {
          return { ok: false, error: '投稿が見つかりませんでした。' };
        }
        await tx
          .delete(postShareLinksTable)
          .where(and(
            eq(postShareLinksTable.postId, postId),
            eq(postShareLinksTable.postIdentifier, latest.identifier),
          ));
        return { ok: true };
      });
    } catch (e) {
      logger.error({ err: e }, 'Failed to revoke share link');
      return { ok: false, error: '共有リンクを無効にできませんでした。' };
    }
  }

  async function handleLoadHistory(): Promise<ActionResult<PostVersion[]>> {
    'use server';
    const permission = await checkPostPermission(postId);
    if (!permission.ok) {
      return permission;
    }
    try {
      return { ok: true, data: await selectPostVersions(postId) };
    } catch (e) {
      logger.error({ err: e }, 'Failed to load post history');
      return { ok: false, error: '編集履歴を読み込めませんでした。' };
    }
  }

  async function handleSetVersionPrivate(identifier: number, isPrivate: boolean): Promise<ActionResult<PostVersion[]>> {
    'use server';
    const permissionError = await checkPermission('admin');
    if (permissionError) {
      return { ok: false, error: permissionError };
    }
    if (!Number.isSafeInteger(identifier) || identifier <= 0 || typeof isPrivate !== 'boolean') {
      return { ok: false, error: '指定された版が正しくありません。' };
    }
    try {
      await db.transaction(async (tx) => {
        // 同時に操作されても公開中の版がなくならないよう、ロックしてから確認する
        await lockPost(tx, postId);
        const versions = await tx
          .select({
            identifier: postContentsTable.identifier,
            isPrivate: postContentsTable.isPrivate,
            publishedAt: postContentsTable.publishedAt,
            updatedAt: postContentsTable.updatedAt,
          })
          .from(postContentsTable)
          .where(eq(postContentsTable.postId, postId));
        const target = versions.find((version) => version.identifier === identifier);
        if (!target) {
          throw new PostActionError('指定された版が見つかりませんでした。');
        }
        if (!target.publishedAt) {
          throw new PostActionError('公開されていない版（下書き）の公開設定は変更できません。');
        }
        if (target.isPrivate === isPrivate) {
          return;
        }
        const hasOtherPublicVersion = versions.some((version) => (
          version.identifier !== identifier && version.publishedAt !== null && !version.isPrivate
        ));
        if (isPrivate && !hasOtherPublicVersion) {
          throw new PostActionError(
            '公開中の版がなくなるため、この版は非公開にできません。記事全体を非公開にする場合は、「非公開にする」を設定して保存してください。',
          );
        }
        await tx
          .update(postContentsTable)
          // 内容の編集ではないため、更新日時（最終保存日時として表示される）は変更しない
          .set({ isPrivate, updatedAt: target.updatedAt })
          .where(and(eq(postContentsTable.postId, postId), eq(postContentsTable.identifier, identifier)));
      });
      return { ok: true, data: await selectPostVersions(postId) };
    } catch (e) {
      if (!(e instanceof PostActionError)) {
        logger.error({ err: e }, 'Failed to change version visibility');
      }
      return { ok: false, error: toErrorMessage(e, '版の公開設定を変更できませんでした。') };
    }
  }

  async function handleUploadImage(formData: FormData): Promise<ActionResult<ImageInfo>> {
    'use server';
    return await saveUploadedImage(formData);
  }

  async function handleLoadImages(): Promise<ActionResult<ManagedImage[]>> {
    'use server';
    const permissionError = await checkPermission('member');
    if (permissionError) {
      return { ok: false, error: permissionError };
    }
    try {
      return { ok: true, data: await selectManagedImages() };
    } catch (e) {
      logger.error({ err: e }, 'Failed to load images');
      return { ok: false, error: '画像を読み込めませんでした。' };
    }
  }

  return (
    <div className="mx-auto px-4 py-12">
      <Editor
        postId={postId}
        initialValues={initialValues}
        author={author}
        authorTwitterUsername={post.authorTwitterUsername}
        isTwitterConnected={twitterConnection !== null}
        isAdmin={isAdmin}
        status={status}
        publishedYear={firstPublishedAt ? getFiscalYear(firstPublishedAt) : null}
        expectedYear={getFiscalYear(new Date())}
        firstPublishedAt={firstPublishedAt}
        scheduledPublishAt={latestContent.scheduledPublishAt}
        shareLink={shareLink}
        review={review}
        reviewOptions={reviewOptions}
        lastSavedAt={latestContent.updatedAt}
        availableTags={availableTags}
        commentCount={commentCounts?.commentCount ?? 0}
        unrepliedCommentCount={commentCounts?.unrepliedCount ?? 0}
        onSave={handleSave}
        onPublish={handlePublish}
        onSchedule={handleSchedule}
        onCancelSchedule={handleCancelSchedule}
        onRequestReview={handleRequestReview}
        onWithdrawReview={handleWithdrawReview}
        onCreateShareLink={handleCreateShareLink}
        onRevokeShareLink={handleRevokeShareLink}
        onLoadHistory={handleLoadHistory}
        onSetVersionPrivate={handleSetVersionPrivate}
        onUploadImage={handleUploadImage}
        onLoadImages={handleLoadImages}
      />
    </div>
  );
}
