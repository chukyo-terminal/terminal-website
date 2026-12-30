// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import Alert from '@/components/elements/alert';
import { PRIMARY_BUTTON_CLASS_NAME } from '@/styles/class-names';
import { useTemporaryState } from '@/utils/use-temporary-state';

import BioField from './bio-field';
import { ProfileFormSchema } from '../_lib/profile';

import type { JSX } from 'react';
import type { ActionResult } from '@/types';
import type { ProfileFormValues } from '../_lib/profile';


/**
 * 操作結果の通知を表示する時間（ms）。
 */
const NOTICE_DURATION = 5000;


/**
 * プロフィールの編集フォーム。
 *
 * @param properties - プロパティ
 * @returns フォーム
 */
export default function ProfileForm({ initialValues, onSave }: {
  initialValues: ProfileFormValues;
  onSave: (values: ProfileFormValues) => Promise<ActionResult>;
}): JSX.Element {
  const router = useRouter();
  const [bio, setBio] = useState(initialValues.bio);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useTemporaryState<string>(NOTICE_DURATION);

  /**
   * 入力内容を保存する。
   */
  async function save(): Promise<void> {
    setNotice(null);
    const parsed = ProfileFormSchema.safeParse({ bio });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? '入力内容が正しくありません。');
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      const result = await onSave(parsed.data);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setBio(parsed.data.bio);
      setNotice('保存しました。');
      router.refresh();
    } catch (e) {
      console.error('Failed to save profile:', e);
      setError('保存できませんでした。通信状況を確認してください。');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      className="flex max-w-2xl flex-col gap-4"
    >
      <BioField
        value={bio}
        disabled={isSaving}
        onChange={(value) => {
          setBio(value);
          setError(null);
        }}
      />
      {error && <Alert type="error">{error}</Alert>}
      {notice && <Alert type="success">{notice}</Alert>}
      <button type="submit" disabled={isSaving} className={`${PRIMARY_BUTTON_CLASS_NAME} self-start`}>
        {isSaving ? '保存中...' : '保存'}
      </button>
    </form>
  );
}
