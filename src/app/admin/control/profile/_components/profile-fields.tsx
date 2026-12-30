// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { INPUT_CLASS_NAME } from '@/styles/class-names';

import { BIO_MAX_LENGTH, DISPLAY_NAME_MAX_LENGTH } from '../_lib/profile';

import type { JSX } from 'react';
import type { ProfileFormValues } from '../_lib/profile';


/**
 * プロフィールの入力欄（表示名と自己紹介）。
 *
 * @param properties - プロパティ
 * @returns 入力欄
 */
export default function ProfileFields({ name, values, disabled, onChange }: {
  /** 氏名（表示名を設定しない場合に表示される） */
  name: string;
  values: ProfileFormValues;
  disabled: boolean;
  onChange: (values: ProfileFormValues) => void;
}): JSX.Element {
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">表示名</span>
        <input
          type="text"
          name="displayName"
          value={values.displayName}
          maxLength={DISPLAY_NAME_MAX_LENGTH}
          placeholder={name}
          autoComplete="off"
          disabled={disabled}
          onChange={(event) => onChange({ ...values, displayName: event.target.value })}
          className={INPUT_CLASS_NAME}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">自己紹介</span>
        <textarea
          name="bio"
          value={values.bio}
          rows={6}
          maxLength={BIO_MAX_LENGTH}
          disabled={disabled}
          onChange={(event) => onChange({ ...values, bio: event.target.value })}
          className={`${INPUT_CLASS_NAME} resize-y leading-relaxed`}
        />
        <span className="self-end text-xs tabular-nums text-gray-400">{values.bio.length} / {BIO_MAX_LENGTH}</span>
      </label>
    </>
  );
}
