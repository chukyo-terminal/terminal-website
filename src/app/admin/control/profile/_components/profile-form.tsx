// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import Alert from '@/components/elements/alert';
import { PRIMARY_BUTTON_CLASS_NAME } from '@/styles/class-names';
import { useTemporaryState } from '@/utils/use-temporary-state';

import ProfileFields from './profile-fields';
import { OwnProfileFormSchema } from '../_lib/profile';

import type { JSX } from 'react';
import type { ActionResult } from '@/types';
import type { MemberTitle } from '@/lib/organization';
import type { OwnProfileFormValues, ProfileFormValues } from '../_lib/profile';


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
export default function ProfileForm({ name, initialValues, titles, onSave }: {
  /** 氏名 */
  name: string;
  initialValues: ProfileFormValues;
  /** 肩書（取得できない場合は `null`） */
  titles: MemberTitle[] | null;
  onSave: (values: OwnProfileFormValues) => Promise<ActionResult>;
}): JSX.Element {
  const router = useRouter();
  const [values, setValues] = useState(initialValues);
  // 変更するまでは `null`（一度も選んでいない会員の既定の設定を、ほかの項目の保存で固定しないため）
  const [publicRoleDns, setPublicRoleDns] = useState<string[] | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useTemporaryState<string>(NOTICE_DURATION);

  const selectedRoleDns = publicRoleDns ?? titles?.filter(({ isPublic }) => isPublic).map(({ dn }) => dn) ?? [];

  /**
   * 入力内容を保存する。
   */
  async function save(): Promise<void> {
    setNotice(null);
    const parsed = OwnProfileFormSchema.safeParse({ ...values, publicRoleDns });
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
      setValues({ displayName: parsed.data.displayName, bio: parsed.data.bio });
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
      className="flex flex-col gap-4"
    >
      <ProfileFields
        name={name}
        values={values}
        disabled={isSaving}
        onChange={(changed) => {
          setValues(changed);
          setError(null);
        }}
      />
      {titles === null && <p className="text-sm text-gray-400">肩書を読み込めませんでした。</p>}
      {titles && titles.length > 0 && (
        <fieldset disabled={isSaving} className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">公開する肩書</legend>
          {titles.map((title) => (
            <label key={title.dn} className="flex cursor-pointer items-center gap-2 self-start text-sm">
              <input
                type="checkbox"
                checked={selectedRoleDns.includes(title.dn)}
                onChange={(event) => {
                  setPublicRoleDns(event.target.checked
                    ? [...selectedRoleDns, title.dn]
                    : selectedRoleDns.filter((dn) => dn !== title.dn));
                  setError(null);
                }}
                className="h-4 w-4 accent-emerald-500"
              />
              {title.name}
            </label>
          ))}
        </fieldset>
      )}
      {error && <Alert type="error">{error}</Alert>}
      {notice && <Alert type="success">{notice}</Alert>}
      <button type="submit" disabled={isSaving} className={`${PRIMARY_BUTTON_CLASS_NAME} self-start`}>
        {isSaving ? '保存中...' : '保存'}
      </button>
    </form>
  );
}
