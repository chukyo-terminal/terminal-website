// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { PHASE_PRODUCTION_BUILD } from 'next/constants';


/**
 * サーバーの起動時に1回実行する処理。
 *
 * - 問い合わせ者からの返信メールの自動確認を開始する（受信メールの設定がされている場合のみ）
 * - 公開予約の時刻を過ぎた記事の自動公開を開始する
 * - LDAP の会員の情報の定期的な同期を開始する（LDAP の接続設定がされている場合のみ）
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) {
    return;
  }
  const { startContactMailPolling } = await import('@/utils/contact-mail-sync');
  startContactMailPolling();
  const { startScheduledPublishing } = await import('@/utils/scheduled-publish');
  startScheduledPublishing();
  const { startMemberSync } = await import('@/utils/member-sync');
  startMemberSync();
}
