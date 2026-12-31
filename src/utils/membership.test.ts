// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it } from 'vitest';

import { isCurrentMembershipStatus } from './membership';


describe('isCurrentMembershipStatus', () => {
  it.each(['active', 'inactive', 'restricted'])('在籍中とみなす: %s', (status) => {
    expect(isCurrentMembershipStatus(status)).toBe(true);
  });

  it.each(['withdrawn', 'expelled', '', 'ACTIVE', null])('在籍中とみなさない: %j', (status) => {
    expect(isCurrentMembershipStatus(status)).toBe(false);
  });
});
