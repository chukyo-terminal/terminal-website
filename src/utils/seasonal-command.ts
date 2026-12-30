// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { isChristmas, isNewYearHolidays, isYearTurn } from '@/utils/date';


/**
 * 期間限定の隠しコマンド。トップページのプロンプトで実行できる。
 */
export type SeasonalCommand = {
  name: 'christmas' | 'omikuji' | 'joya';
  command: string;
  /** コマンドを実行するキー入力 */
  keys: string;
  /** ブート画面に手がかりとして表示する cron の日時 */
  schedule: string;
  isActive: (date: Date) => boolean;
};


/**
 * 期間が重なる場合は、先にあるものを優先する。
 */
export const SEASONAL_COMMANDS: readonly SeasonalCommand[] = [
  { name: 'christmas', command: './xmas.sh', keys: 'xmas', schedule: '0 0 24,25 12 *', isActive: isChristmas },
  { name: 'omikuji', command: './omikuji.sh', keys: 'omikuji', schedule: '0 0 1-3 1 *', isActive: isNewYearHolidays },
  { name: 'joya', command: './joya.sh', keys: 'joya', schedule: '0 0 31 12 *', isActive: isYearTurn },
];


/**
 * 実行できる期間限定の隠しコマンドを返す。
 *
 * @param date - 日時
 * @returns 隠しコマンドの一覧。期間外の場合は空
 */
export function findSeasonalCommands(date: Date): SeasonalCommand[] {
  return SEASONAL_COMMANDS.filter((item) => item.isActive(date));
}
