// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import type { LicensedPackage } from '@/generated/licenses.mjs';


/**
 * パッケージのライセンスを表示するページのパスを返す。
 *
 * @param item - パッケージ
 * @returns サイト内のパス
 */
export const getLicensePath = ({ name, version }: LicensedPackage): string => `/credits/licenses/${name}@${version}`;


/**
 * ライセンス名を表示用に変換する。
 *
 * @param license - ライセンス名
 * @returns 表示する文字列
 */
export const formatLicenseName = (license: string): string => (
  license === 'Unknown' ? 'ライセンス名の記載なし' : license
);
