// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import type { JSX } from 'react';
import type { ActionResult } from '@/types';

/**
 * 新規投稿の入力欄。
 *
 * @param properties - プロパティ
 * @returns 入力欄
 */
export default function NewPostForm({
  currentUserId,
  authors,
  onCreate,
}: {
  /** ログインしているユーザーのID（著者の既定値） */
  currentUserId: number;
  /** 著者として選べるユーザー（自分以外を著者にできない場合は空の配列） */
  authors: { id: number; name: string; displayName: string | null }[];
  onCreate: (authorId: number, slug: string, title: string) => Promise<ActionResult<number>>;
}): JSX.Element {
  const router = useRouter();
  const [authorId, setAuthorId] = useState<number>(currentUserId);
  const [slug, setSlug] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setIsCreating(true);
        setError(null);
        try {
          const result = await onCreate(authorId, slug, title);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          router.push(`./${result.data}`);
        } catch (e) {
          console.error('Failed to create post:', e);
          setError('作成できませんでした。通信状況を確認してください。');
        } finally {
          setIsCreating(false);
        }
      }}
      className="flex flex-col gap-4 py-4"
    >
      {authors.length > 0 && (
        <select
          aria-label="著者"
          value={authorId}
          onChange={(e) => setAuthorId(Number(e.target.value))}
          className="border p-2"
        >
          {authors.map((user) => (
            <option key={user.id} value={user.id} className="bg-gray-700">
              {`${user.name}${user.displayName ? ` (${user.displayName})` : ''}`}
            </option>
          ))}
        </select>
      )}
      <input
        type="text"
        value={slug}
        onChange={(e) => setSlug(e.target.value)}
        placeholder="スラッグ"
        className="border p-2"
      />
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="タイトル"
        className="border p-2"
      />
      {error && <p role="alert" className="text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={isCreating}
        className="bg-blue-500 text-white p-2 rounded"
      >
        {isCreating ? '作成中...' : '作成'}
      </button>
    </form>
  );
}
