// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import 'server-only';

import packageJson from '../../package.json';


/**
 * ソースコードの公開先。
 */
export const SOURCE_CODE_URL = packageJson.homepage;


/**
 * 開発者の一覧。
 */
export const CONTRIBUTORS = packageJson.contributors;
