// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { OwnProfileFormSchema, ProfileFormSchema } from './profile';


describe('ProfileFormSchema', () => {
  it.each(['', '中京 太郎', 'たろう🎉', '★'])('表示名として使える: %j', (displayName) => {
    expect(ProfileFormSchema.parse({ displayName: ` ${displayName} `, bio: '' }).displayName).toBe(displayName);
  });

  it.each([
    ['改行', '太郎\n会長'],
    ['文字の並びを変える文字', '太郎\u202E長会'],
    ['目に見えない文字だけ', '\u200B'],
    ['行の区切り', '太郎\u2028会長'],
  ])('表示名として使えない: %s', (_name, displayName) => {
    expect(ProfileFormSchema.safeParse({ displayName, bio: '' }).error?.issues[0].message)
      .toBe('表示名に使用できない文字が含まれています。');
  });

  it('長さを制限する', () => {
    expect(ProfileFormSchema.safeParse({ displayName: 'あ'.repeat(50), bio: 'あ'.repeat(500) }).success).toBe(true);
    expect(ProfileFormSchema.safeParse({ displayName: 'あ'.repeat(51), bio: 'あ'.repeat(501) }).error?.issues)
      .toHaveLength(2);
  });
});


describe('OwnProfileFormSchema', () => {
  it('公開する役職を変更しない場合は null を受け付ける', () => {
    expect(OwnProfileFormSchema.safeParse({ displayName: '', bio: '', publicRoleDns: null }).success).toBe(true);
    expect(OwnProfileFormSchema.safeParse({ displayName: '', bio: '' }).success).toBe(false);
  });
});
