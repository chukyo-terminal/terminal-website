// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { LoaderCircle } from 'lucide-react';

import Alert from '@/components/elements/alert';
import { INPUT_CLASS_NAME, PRIMARY_BUTTON_CLASS_NAME } from '@/styles/class-names';
import { useSubmission } from '@/utils/use-submission';

import { NewPostSchema, normalizeSlugInput } from '../../[postId]/_lib/post-form';
import Field from '../../_components/field';

import type { JSX } from 'react';
import type { CreatePostResult } from '../../[postId]/_lib/post-form';


/**
 * 新規投稿の入力欄。作成すると、本文を書く編集画面に移動する。
 *
 * @param properties - プロパティ
 * @returns 入力欄
 */
export default function NewPostForm({
  expectedYear,
  onCreate,
}: {
  /** 今公開した場合の公開年度 */
  expectedYear: number;
  onCreate: (slug: string, title: string) => Promise<CreatePostResult>;
}): JSX.Element {
  const router = useRouter();
  const { isSubmitting, error, setError, submit } = useSubmission();
  const titleReference = useRef<HTMLInputElement>(null);
  const slugReference = useRef<HTMLInputElement>(null);
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  // 入力を始める前からエラーを表示しないよう、一度作成しようとするまでは表示しない
  const [isValidated, setIsValidated] = useState(false);
  // 作成に失敗した理由（`error`）が、スラッグの重複かどうか
  const [isSlugConflict, setIsSlugConflict] = useState(false);

  const parsed = NewPostSchema.safeParse({ slug, title });
  const issues = isValidated && !parsed.success ? parsed.error.issues : [];
  const titleError = issues.find((issue) => issue.path[0] === 'title')?.message;
  const slugError = issues.find((issue) => issue.path[0] === 'slug')?.message
    ?? (isSlugConflict && error ? error : undefined);

  /**
   * 投稿を作成し、編集画面に移動する。入力内容に誤りがある場合は、最初の誤りの入力欄にフォーカスする。
   */
  async function create(): Promise<void> {
    if (!parsed.success) {
      setIsValidated(true);
      const isTitleInvalid = parsed.error.issues.some((issue) => issue.path[0] === 'title');
      (isTitleInvalid ? titleReference : slugReference).current?.focus();
      return;
    }
    setIsSlugConflict(false);
    await submit(async () => {
      const result = await onCreate(slug, title);
      if (!result.ok) {
        if (result.isSlugConflict) {
          setIsSlugConflict(true);
          slugReference.current?.focus();
        }
        return result.error;
      }
      router.push(`/admin/control/posts/${result.postId}`);
      return null;
    }, '作成できませんでした。通信状況を確認してください。');
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void create();
      }}
      className="flex flex-col gap-5"
      noValidate
    >
      {/* 作成後に移動する編集画面と、同じ列の幅にする */}
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Field label="タイトル" htmlFor="post-title" error={titleError}>
          <input
            ref={titleReference}
            id="post-title"
            type="text"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              // スラッグの重複は、タイトルを変えても解消しない
              if (!isSlugConflict) {
                setError(null);
              }
            }}
            placeholder="記事のタイトル"
            autoComplete="off"
            autoFocus
            required
            readOnly={isSubmitting}
            aria-invalid={!!titleError}
            aria-describedby={titleError ? 'post-title-error' : undefined}
            className={`${INPUT_CLASS_NAME} text-lg`}
          />
        </Field>
        <Field label="スラッグ" htmlFor="post-slug" error={slugError}>
          <input
            ref={slugReference}
            id="post-slug"
            type="text"
            value={slug}
            onChange={(event) => {
              setSlug(normalizeSlugInput(event.target.value));
              setError(null);
            }}
            placeholder="example-post"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            readOnly={isSubmitting}
            aria-invalid={!!slugError}
            aria-describedby={slugError ? 'post-slug-error post-slug-url' : 'post-slug-url'}
            className={`${INPUT_CLASS_NAME} font-mono`}
          />
          <p id="post-slug-url" className="text-xs break-all text-gray-400">
            URL: /posts/{expectedYear}/{slug || '…'}
          </p>
        </Field>
      </div>
      {error && !isSlugConflict && <Alert type="error">{error}</Alert>}
      <button type="submit" disabled={isSubmitting} className={`${PRIMARY_BUTTON_CLASS_NAME} self-start`}>
        {isSubmitting && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />}
        {isSubmitting ? '作成中…' : '作成して本文を書く'}
      </button>
    </form>
  );
}
