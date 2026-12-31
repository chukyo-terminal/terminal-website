// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { z } from 'zod';


/**
 * 表示名の最大文字数。
 */
export const DISPLAY_NAME_MAX_LENGTH = 50;


/**
 * 自己紹介の最大文字数。
 */
export const BIO_MAX_LENGTH = 500;


/**
 * 表示名に使えない文字（改行などの制御文字と、前後の文字の並びを変える文字）。
 */
const DISALLOWED_NAME_CHARACTERS = /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u;


/**
 * 目に見える文字。
 */
const VISIBLE_CHARACTERS = /[\p{L}\p{N}\p{P}\p{S}]/u;


/**
 * プロフィールの編集フォームのスキーマ定義。どちらも、空の場合は設定しないことを表す。
 */
export const ProfileFormSchema = z.object({
  displayName: z
    .string()
    .trim()
    .max(DISPLAY_NAME_MAX_LENGTH, `表示名は${DISPLAY_NAME_MAX_LENGTH}文字以内で入力してください。`)
    .refine(
      (value) => value === '' || (VISIBLE_CHARACTERS.test(value) && !DISALLOWED_NAME_CHARACTERS.test(value)),
      '表示名に使用できない文字が含まれています。',
    ),
  bio: z
    .string()
    .trim()
    .max(BIO_MAX_LENGTH, `自己紹介は${BIO_MAX_LENGTH}文字以内で入力してください。`),
});


/**
 * プロフィールの編集フォームの入力値。
 */
export type ProfileFormValues = z.input<typeof ProfileFormSchema>;


/**
 * 自分のプロフィールの編集フォームのスキーマ定義。
 */
export const OwnProfileFormSchema = ProfileFormSchema.extend({
  /** 公開する役職の DN（選択を変更しない場合は `null`） */
  publicRoleDns: z.array(z.string()).nullable(),
});


/**
 * 自分のプロフィールの編集フォームの入力値。
 */
export type OwnProfileFormValues = z.input<typeof OwnProfileFormSchema>;


/**
 * 表示名か自己紹介を設定している会員。
 */
export type MemberProfile = ProfileFormValues & {
  /** ユーザーID */
  id: number;
  /** 氏名 */
  name: string;
  /** プロフィールページが公開されている（公開されている記事がある）かどうか */
  isPublic: boolean;
};
