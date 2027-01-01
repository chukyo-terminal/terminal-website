// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import Alert from '@/components/elements/alert';
import BackLink from '@/components/elements/back-link';
import { DeleteModal } from '@/components/elements/form-modal';
import NewTabLink from '@/components/elements/new-tab-link';
import { PRIMARY_BUTTON_CLASS_NAME, SECONDARY_BUTTON_CLASS_NAME } from '@/styles/class-names';
import { formatDateTime } from '@/utils/date';
import { useSubmission } from '@/utils/use-submission';

import { TWITTER_PATH } from '../_lib/authorization';

import type { JSX } from 'react';
import type { ActionResult } from '@/types';
import type { TwitterConnection } from '@/utils/twitter-connection';
import type { ConnectionResult } from '../_lib/authorization';


/**
 * 連携の結果の通知。
 */
const RESULT_NOTICES: Record<ConnectionResult, { type: 'success' | 'error'; message: string }> = {
  connected: { type: 'success', message: '連携しました。' },
  canceled: { type: 'error', message: '連携をキャンセルしました。' },
  failed: { type: 'error', message: '連携できませんでした。' },
};


/**
 * 記事の公開を告知する Twitter のアカウントの管理画面。
 *
 * @param properties - プロパティ
 * @returns 管理画面
 */
export default function TwitterConnectionManager({ connection, isConfigured, result, onConnect, onDisconnect }: {
  /** 連携しているアカウント（連携していない場合は `null`） */
  connection: TwitterConnection | null;
  /** Twitter の API の設定がされているかどうか */
  isConfigured: boolean;
  /** 連携の結果（連携した直後でない場合は `null`） */
  result: string | null;
  /** 連携を始める。Twitter の認可画面の URL を返す */
  onConnect: () => Promise<ActionResult<string>>;
  onDisconnect: () => Promise<ActionResult>;
}): JSX.Element {
  const router = useRouter();
  const { isSubmitting, error, submit } = useSubmission();
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const notice = result !== null && Object.hasOwn(RESULT_NOTICES, result)
    ? RESULT_NOTICES[result as ConnectionResult]
    : null;

  const connect = (): Promise<void> => submit(async () => {
    const response = await onConnect();
    if (!response.ok) {
      return response.error;
    }
    globalThis.location.assign(response.data);
    return null;
  }, '連携を始められませんでした。');

  const disconnect = async (): Promise<string | null> => {
    const response = await onDisconnect();
    if (!response.ok) {
      return response.error;
    }
    setIsDisconnecting(false);
    // 連携したときの通知が残らないよう、クエリパラメーターを取り除く
    router.replace(TWITTER_PATH);
    router.refresh();
    return null;
  };

  return (
    <div className="flex flex-col gap-6">
      <BackLink href="/admin/control/posts">投稿管理</BackLink>
      <h1 className="text-2xl">Twitter連携</h1>
      {notice && <Alert type={notice.type}>{notice.message}</Alert>}
      {error && <Alert type="error">{error}</Alert>}
      {!isConfigured && <p className="text-gray-400">Twitter API の設定がありません。</p>}
      {isConfigured && !connection && (
        <button
          type="button"
          className={`${PRIMARY_BUTTON_CLASS_NAME} w-fit`}
          disabled={isSubmitting}
          onClick={() => void connect()}
        >
          連携する
        </button>
      )}
      {connection && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-gray-700 p-4">
          <div>
            <NewTabLink href={`https://x.com/${connection.username}`}>
              @{connection.username}
            </NewTabLink>
            <p className="text-sm text-gray-400">{formatDateTime(connection.connectedAt)} に連携</p>
          </div>
          <button type="button" className={SECONDARY_BUTTON_CLASS_NAME} onClick={() => setIsDisconnecting(true)}>
            連携を解除
          </button>
        </div>
      )}
      {isDisconnecting && connection && (
        <DeleteModal
          title="連携の解除"
          submitLabel="解除"
          onSubmit={disconnect}
          onClose={() => setIsDisconnecting(false)}
        >
          <p>@{connection.username} との連携を解除します。記事を公開しても、Twitterに投稿されなくなります。</p>
        </DeleteModal>
      )}
    </div>
  );
}
