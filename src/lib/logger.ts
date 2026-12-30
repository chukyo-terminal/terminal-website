// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { pino } from 'pino';


/**
 * サーバー側のログを出力するロガー。コンソール（標準出力）に JSON 形式で出力する。
 *
 * 出力する最低のレベルは `LOG_LEVEL` で指定する（指定しない場合は、本番環境では `info`、それ以外では `debug`）。
 * ブラウザーで実行するコードでは使用しない。
 */
export const logger = pino({
  level: process.env.LOG_LEVEL?.trim() || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
});
