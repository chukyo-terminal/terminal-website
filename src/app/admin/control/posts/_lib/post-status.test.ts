// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { getPostStatus } from './post-status';


describe('getPostStatus', () => {
  const date = new Date('2026-11-17T00:00:00Z');

  it.each([
    ['一度も公開していない', null, null, 'draft'],
    ['最新の版を公開している', date, date, 'published'],
    ['公開した後に、未公開の変更がある', null, date, 'published-with-draft'],
  ])('%s', (_name, latestPublishedAt, firstPublishedAt, expected) => {
    expect(getPostStatus(latestPublishedAt, firstPublishedAt)).toBe(expected);
  });
});
