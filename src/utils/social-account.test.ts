// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { findDiscordUserId, findSocialUsername, toSocialLinks } from './social-account';


describe('findSocialUsername', () => {
  it('指定したサービスのユーザー名を取り出す', () => {
    const values = ['github:1 {"displayName":"octo-cat"}', 'twitter:2 {"displayName":"chukyo_terminal"}'];

    expect(findSocialUsername(values, 'twitter')).toBe('chukyo_terminal');
    expect(findSocialUsername(values, 'github')).toBe('octo-cat');
  });

  it('形式が正しくない値を飛ばして、次の値を使う', () => {
    const values = [
      'github:1', 'github:2 {', 'github:3 null', 'github:4 {"displayName":5}', 'github:6 {"displayName":"ok"}',
    ];

    expect(findSocialUsername(values, 'github')).toBe('ok');
  });

  it.each(['a/b', 'a b', '@name', '-name', '../name', 'name?x=1', 'a'.repeat(40), ''])(
    'URL に埋め込めないユーザー名は使わない: %j',
    (username) => {
      expect(findSocialUsername([`github:1 ${JSON.stringify({ displayName: username })}`], 'github')).toBeNull();
    },
  );

  it('連携していなければ null を返す', () => {
    expect(findSocialUsername([], 'twitter')).toBeNull();
    expect(findSocialUsername(['twitter2:1 {"displayName":"name"}'], 'twitter')).toBeNull();
  });
});


describe('findDiscordUserId', () => {
  it('Discord のユーザーID を取り出す', () => {
    expect(findDiscordUserId([
      'github:1 {"displayName":"octo-cat"}', 'discord:80351110224678912 {"displayName":"Nelly","handle":"nelly"}',
    ])).toBe('80351110224678912');
  });

  it('連携していない場合や、ID の形式が正しくない場合は null を返す', () => {
    expect(findDiscordUserId([])).toBeNull();
    expect(findDiscordUserId(['github:80351110224678912 {}', 'discord:everyone {}', 'discord:1> {}'])).toBeNull();
  });
});


describe('toSocialLinks', () => {
  it('連携しているサービスのリンクだけを返す', () => {
    expect(toSocialLinks({ twitterUsername: null, githubUsername: null })).toEqual([]);
    expect(toSocialLinks({ twitterUsername: 'chukyo_terminal', githubUsername: 'octo-cat' })).toEqual([
      { service: 'twitter', label: 'Twitter (@chukyo_terminal)', url: 'https://x.com/chukyo_terminal' },
      { service: 'github', label: 'GitHub (octo-cat)', url: 'https://github.com/octo-cat' },
    ]);
  });
});
