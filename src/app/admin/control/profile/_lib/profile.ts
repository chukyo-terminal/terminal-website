// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { z } from 'zod';


/**
 * 自己紹介の最大文字数。
 */
export const BIO_MAX_LENGTH = 500;


/**
 * プロフィールの編集フォームのスキーマ定義。
 */
export const ProfileFormSchema = z.object({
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
 * 自己紹介を設定している会員。
 */
export type MemberBio = {
  /** ユーザーID */
  id: number;
  name: string;
  bio: string;
  /** プロフィールページが公開されている（公開されている記事がある）かどうか */
  isPublic: boolean;
};
