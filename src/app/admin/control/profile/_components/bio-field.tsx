// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { INPUT_CLASS_NAME } from '@/styles/class-names';

import { BIO_MAX_LENGTH } from '../_lib/profile';

import type { JSX } from 'react';


/**
 * 自己紹介の入力欄。
 *
 * @param properties - プロパティ
 * @returns 入力欄
 */
export default function BioField({ value, disabled, autoFocus, onChange }: {
  value: string;
  disabled: boolean;
  autoFocus?: boolean;
  onChange: (value: string) => void;
}): JSX.Element {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium">自己紹介</span>
      <textarea
        name="bio"
        value={value}
        rows={6}
        maxLength={BIO_MAX_LENGTH}
        disabled={disabled}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
        className={`${INPUT_CLASS_NAME} resize-y leading-relaxed`}
      />
      <span className="self-end text-xs tabular-nums text-gray-400">{value.length} / {BIO_MAX_LENGTH}</span>
    </label>
  );
}
