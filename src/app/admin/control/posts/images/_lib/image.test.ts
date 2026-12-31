// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import {
  countByUsage, DEFAULT_IMAGE_FILTERS, filterAndSortImages, formatImageType, getImageUsageStatus,
} from './image';

import type { ImageListFilters, ManagedImage } from './image';


const CURRENT = { postId: 1, title: '最新の版で使っている記事', isInLatestVersion: true };
const HISTORY = { postId: 2, title: '過去の版で使っていた記事', isInLatestVersion: false };


/**
 * 画像を作る。
 *
 * @param id - 画像ID
 * @param values - 既定値から変える項目
 * @returns 画像
 */
const createImage = (id: string, values: Partial<ManagedImage>): ManagedImage => ({
  id, fileName: 'a.png', mimeType: 'image/png', size: 1, width: 1, height: 1, createdAt: new Date(2026, 0, 1),
  uploaderName: null, usages: [], ...values,
});


const IMAGES = [
  createImage('a', { fileName: '図10.png', size: 300, usages: [HISTORY, CURRENT] }),
  createImage('b', { fileName: '図2.png', size: 100, createdAt: new Date(2026, 0, 3), usages: [HISTORY] }),
  createImage('c', { fileName: 'Ｐｈｏｔｏ.png', size: 200, createdAt: new Date(2026, 0, 2) }),
];


describe('getImageUsageStatus', () => {
  it('最新の版で使っていれば current、過去の版だけなら history とする', () => {
    expect(IMAGES.map((image) => getImageUsageStatus(image))).toEqual(['current', 'history', 'unused']);
  });
});


describe('filterAndSortImages', () => {
  it.each([
    [{}, ['b', 'c', 'a']],
    [{ sort: 'created-asc' }, ['a', 'c', 'b']],
    [{ sort: 'size-desc' }, ['a', 'c', 'b']],
    [{ usage: 'used' }, ['b', 'a']],
    [{ usage: 'unused' }, ['c']],
    [{ query: 'photo' }, ['c']],
    [{ query: '最新の版' }, ['a']],
  ] satisfies [Partial<ImageListFilters>, string[]][])('%o', (filters, expected) => {
    expect(filterAndSortImages(IMAGES, { ...DEFAULT_IMAGE_FILTERS, ...filters }).map(({ id }) => id)).toEqual(expected);
  });

  it('ファイル名の順では、数字を大きさで比べる', () => {
    const images = filterAndSortImages(IMAGES, { query: '図', usage: 'all', sort: 'name' });

    expect(images.map(({ fileName }) => fileName)).toEqual(['図2.png', '図10.png']);
  });
});


describe('countByUsage', () => {
  it('キーワードに一致する画像を、使用状況ごとに数える', () => {
    expect(countByUsage(IMAGES, '')).toEqual({ all: 3, used: 2, unused: 1 });
    expect(countByUsage(IMAGES, 'photo')).toEqual({ all: 1, used: 0, unused: 1 });
  });
});


describe('formatImageType', () => {
  it('形式の名前だけを大文字で表示する', () => {
    expect(formatImageType('image/jpeg')).toBe('JPEG');
  });
});
