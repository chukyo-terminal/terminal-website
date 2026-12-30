// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useState } from 'react';

import { ExternalLink } from 'lucide-react';

import CopyButton from '@/components/elements/copy-button';
import FormModal from '@/components/elements/form-modal';
import { INPUT_CLASS_NAME } from '@/styles/class-names';
import { formatDateTime } from '@/utils/date';
import {
  DEFAULT_SHARE_LINK_DURATION, SHARE_LINK_DURATIONS, getSharedPostPath, isShareLinkDuration,
} from '@/utils/post-share';

import type { JSX } from 'react';
import type { ShareLink, ShareLinkDuration } from '@/utils/post-share';
import type { ActionResult } from '@/types';


type ShareDialogProperties = {
  /** 発行済みの有効な共有リンク */
  initialLink: ShareLink | null;
  /** 未保存の変更があるかどうか */
  hasUnsavedChanges: boolean;
  onCreate: (days: ShareLinkDuration) => Promise<ActionResult<ShareLink>>;
  onRevoke: () => Promise<ActionResult>;
  /** 共有リンクを発行・無効化した後に呼ばれる */
  onChange: () => void;
  onRequestClose: () => void;
};


/**
 * 未公開の記事の限定共有を設定する画面。
 *
 * @param properties - プロパティ
 * @returns 限定共有の設定画面
 */
export default function ShareDialog({
  initialLink,
  hasUnsavedChanges,
  onCreate,
  onRevoke,
  onChange,
  onRequestClose,
}: ShareDialogProperties): JSX.Element {
  const [link, setLink] = useState(initialLink);
  const [days, setDays] = useState<ShareLinkDuration>(DEFAULT_SHARE_LINK_DURATION);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const url = link && new URL(
    getSharedPostPath(link.token),
    process.env.NEXT_PUBLIC_APP_URL || globalThis.location.origin,
  ).href;

  /**
   * 共有リンクを変更する処理を実行し、失敗した場合はエラーを表示する。
   *
   * @param action - 実行する処理。成功した場合は、変更後の共有リンクを返す
   */
  async function run(action: () => Promise<ActionResult<ShareLink | null>>): Promise<void> {
    setIsBusy(true);
    setError(null);
    try {
      const result = await action();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setLink(result.data);
      onChange();
    } catch (e) {
      console.error('Failed to change share link:', e);
      setError('変更できませんでした。通信状況を確認してください。');
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <FormModal
      title="限定共有"
      submitLabel={link ? null : 'リンクを発行'}
      tone="create"
      isSubmitting={isBusy}
      error={null}
      onSubmit={() => run(() => onCreate(days))}
      onDelete={link ? () => void run(async () => {
        const result = await onRevoke();
        return result.ok ? { ok: true, data: null } : result;
      }) : undefined}
      deleteLabel="リンクを無効にする"
      closeLabel="閉じる"
      isClosableWhileSubmitting
      submitsOnEnter={false}
      onClose={onRequestClose}
    >
      <div className="flex flex-col gap-3 text-sm">
        {hasUnsavedChanges && <p className="text-amber-300">未保存の変更は、共有ページに表示されません。</p>}
        {link && url ? (
          <>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={url}
                aria-label="共有リンク"
                onFocus={(event) => event.target.select()}
                className={`${INPUT_CLASS_NAME} min-w-0 flex-1`}
              />
              <CopyButton
                text={url}
                label="コピー"
                isIconOnly
                className="rounded border border-gray-600 px-3 hover:bg-gray-700"
              />
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                title="共有ページを表示"
                aria-label="共有ページを表示"
                className="inline-flex items-center rounded border border-gray-600 px-3 hover:bg-gray-700"
              >
                <ExternalLink className="h-4 w-4" aria-hidden />
              </a>
            </div>
            <p className="text-gray-400">有効期限: {formatDateTime(link.expiresAt)}</p>
          </>
        ) : (
          <label className="flex items-center gap-3">
            <span className="text-gray-300">有効期間</span>
            <select
              value={days}
              onChange={(event) => {
                const value = Number(event.target.value);
                if (isShareLinkDuration(value)) {
                  setDays(value);
                }
              }}
              className={`${INPUT_CLASS_NAME} w-auto!`}
            >
              {SHARE_LINK_DURATIONS.map((duration) => (
                <option key={duration} value={duration}>{duration}日間</option>
              ))}
            </select>
          </label>
        )}
        {error && <p role="alert" className="text-red-300">{error}</p>}
      </div>
    </FormModal>
  );
}
