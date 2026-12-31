// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { findDisplayedVersion, getVersionLabel, isPublicVersion, numberPostVersions } from './post-versions';

import type { PostVersion } from './post-versions';


const DATE = new Date('2026-11-17T00:00:00Z');


/**
 * 番号を付ける前の版を作る。
 *
 * @param identifier - 版の識別子
 * @param state - 版の状態
 * @returns 版
 */
const createVersion = (
  identifier: number,
  state: 'public' | 'private' | 'draft',
): Omit<PostVersion, 'number'> => ({
  identifier,
  title: '題名',
  description: null,
  content: '本文',
  isPrivate: state === 'private',
  publishedAt: state === 'draft' ? null : DATE,
  createdAt: DATE,
  updatedAt: DATE,
});


describe('numberPostVersions', () => {
  it('非公開の版も数え、下書きには番号を付けない', () => {
    const versions = numberPostVersions([
      createVersion(10, 'public'),
      createVersion(11, 'private'),
      createVersion(15, 'public'),
      createVersion(16, 'draft'),
    ]);

    expect(versions.map(({ number }) => number)).toEqual([1, 2, 3, null]);
    expect(versions.map((version) => getVersionLabel(version))).toEqual(['第1版', '第2版', '第3版', '下書き']);
  });
});


describe('公開ページに表示する版', () => {
  it('下書きと非公開の版は表示しない', () => {
    const versions = numberPostVersions([
      createVersion(1, 'public'), createVersion(2, 'public'), createVersion(3, 'private'), createVersion(4, 'draft'),
    ]);

    expect(versions.map((version) => isPublicVersion(version))).toEqual([true, true, false, false]);
    expect(findDisplayedVersion(versions)?.identifier).toBe(2);
  });

  it('表示できる版がなければ undefined を返す', () => {
    expect(findDisplayedVersion(numberPostVersions([createVersion(1, 'private'), createVersion(2, 'draft')])))
      .toBeUndefined();
  });
});
