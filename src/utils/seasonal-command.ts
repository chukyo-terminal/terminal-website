// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { isChristmas, isYearTurn } from '@/utils/date';


/**
 * 期間限定の隠しコマンド。トップページのプロンプトで実行できる。
 */
export type SeasonalCommand = {
  name: 'christmas' | 'joya';
  command: string;
  /** コマンドを実行するキー入力 */
  keys: string;
  /** ブート画面に手がかりとして表示する cron の日時 */
  schedule: string;
  isActive: (date: Date) => boolean;
};


export const SEASONAL_COMMANDS: readonly SeasonalCommand[] = [
  { name: 'christmas', command: './xmas.sh', keys: 'xmas', schedule: '0 0 24,25 12 *', isActive: isChristmas },
  { name: 'joya', command: './joya.sh', keys: 'joya', schedule: '0 0 31 12 *', isActive: isYearTurn },
];


/**
 * 実行できる期間限定の隠しコマンドを返す。
 *
 * @param date - 日時
 * @returns 隠しコマンド。期間外の場合は `null`
 */
export function findSeasonalCommand(date: Date): SeasonalCommand | null {
  return SEASONAL_COMMANDS.find((item) => item.isActive(date)) ?? null;
}
