// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { LoaderCircle, Trash2 } from 'lucide-react';

import Modal from '@/components/elements/modal';
import { useSubmission } from '@/utils/use-submission';

import type { JSX, ReactNode } from 'react';


/**
 * モーダル内のボタンの共通クラス。
 */
const BUTTON_CLASS_NAME = 'inline-flex items-center gap-2 rounded px-4 py-2 disabled:cursor-not-allowed '
  + 'disabled:opacity-60';


/**
 * 送信ボタンの配色。
 */
const SUBMIT_CLASS_NAMES = {
  create: 'bg-emerald-600 hover:bg-emerald-700',
  save: 'bg-blue-600 hover:bg-blue-700',
  danger: 'bg-red-600 hover:bg-red-700',
} as const;


/**
 * 送信ボタンとキャンセルボタンがあるモーダル。表示するときにのみ描画する。
 *
 * @param properties - プロパティ
 * @returns モーダルの要素
 */
export default function FormModal({
  title,
  size,
  submitLabel,
  tone,
  isSubmitting,
  error,
  isSubmitFocused = false,
  isSubmitDisabled = false,
  onSubmit,
  onDelete,
  deleteLabel = '削除',
  closeLabel = 'キャンセル',
  isCloseFocused = false,
  isClosableWhileSubmitting = false,
  submitsOnEnter = true,
  noValidate = true,
  onClose,
  children,
}: {
  title: string;
  size?: 'md' | 'lg' | 'xl';
  /** 送信ボタンの表示名（送信できない場合は `null`。送信ボタンを表示しない） */
  submitLabel: string | null;
  tone: keyof typeof SUBMIT_CLASS_NAMES;
  isSubmitting: boolean;
  error: string | null;
  /** 開いたときに、送信ボタンにフォーカスするかどうか */
  isSubmitFocused?: boolean;
  /** 入力が足りないなどの理由で、送信できないかどうか */
  isSubmitDisabled?: boolean;
  onSubmit: () => void | Promise<void>;
  /** 削除や取り消しの処理を始める（既存のものを編集する場合のみ） */
  onDelete?: () => void;
  deleteLabel?: string;
  /** 閉じるボタンの表示名 */
  closeLabel?: string;
  /** 開いたときに、閉じるボタンにフォーカスするかどうか */
  isCloseFocused?: boolean;
  /** 送信中でも閉じられるようにするかどうか */
  isClosableWhileSubmitting?: boolean;
  /** 入力欄で Enter キーを押したときに送信するかどうか（`false` の場合は、送信ボタンでのみ送信する） */
  submitsOnEnter?: boolean;
  /** ブラウザによる入力の検証を無効にするかどうか */
  noValidate?: boolean;
  onClose: () => void;
  children: ReactNode;
}): JSX.Element {
  const isClosable = isClosableWhileSubmitting || !isSubmitting;
  return (
    <Modal
      isOpen
      onRequestClose={() => {
        if (isClosable) {
          onClose();
        }
      }}
      contentLabel={title}
      size={size}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (submitsOnEnter) {
            void onSubmit();
          }
        }}
        className="flex flex-col gap-4"
        noValidate={noValidate}
      >
        {children}
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          {onDelete && (
            <button
              type="button"
              className={
                'mr-auto inline-flex items-center gap-1 rounded px-4 py-2 text-red-400 hover:bg-red-500/10 '
                + 'disabled:cursor-not-allowed disabled:opacity-60'
              }
              disabled={isSubmitting}
              onClick={onDelete}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              {deleteLabel}
            </button>
          )}
          <button
            type="button"
            className={`${BUTTON_CLASS_NAME} bg-gray-600 hover:bg-gray-500`}
            disabled={!isClosable}
            onClick={onClose}
            autoFocus={isCloseFocused}
          >
            {closeLabel}
          </button>
          {submitLabel !== null && (
            <button
              type={submitsOnEnter ? 'submit' : 'button'}
              onClick={submitsOnEnter ? undefined : () => void onSubmit()}
              className={`${BUTTON_CLASS_NAME} text-white ${SUBMIT_CLASS_NAMES[tone]}`}
              disabled={isSubmitting || isSubmitDisabled}
              autoFocus={isSubmitFocused}
            >
              {isSubmitting && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />}
              {submitLabel}
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}


/**
 * 削除の確認のモーダル。表示するときにのみ描画する。
 *
 * @param properties - プロパティ（`children` には、削除する対象と、削除した場合の影響を指定する）
 * @returns モーダルの要素
 */
export function DeleteModal({
  title,
  quote,
  isDeletable = true,
  isSubmitFocused,
  submitLabel = '削除',
  fallbackMessage = `${title}に失敗しました。`,
  onSubmit,
  onClose,
  children,
}: {
  title: string;
  /** 確認のために引用する、削除する対象の本文 */
  quote?: string;
  /** 削除できるかどうか（削除できない場合は、閉じるボタンだけを表示する） */
  isDeletable?: boolean;
  isSubmitFocused?: boolean;
  submitLabel?: string;
  /** 想定外のエラーの場合のメッセージ */
  fallbackMessage?: string;
  /** 削除する。失敗した場合はエラーメッセージを返す */
  onSubmit: () => Promise<string | null>;
  onClose: () => void;
  children: ReactNode;
}): JSX.Element {
  const { isSubmitting, error, submit } = useSubmission();
  return (
    <FormModal
      title={title}
      submitLabel={isDeletable ? submitLabel : null}
      closeLabel={isDeletable ? undefined : '閉じる'}
      isCloseFocused={!isDeletable}
      tone="danger"
      isSubmitting={isSubmitting}
      error={error}
      isSubmitFocused={isSubmitFocused}
      onSubmit={() => submit(onSubmit, fallbackMessage)}
      onClose={onClose}
    >
      {children}
      {quote && (
        <blockquote
          className={
            'max-h-40 overflow-y-auto rounded border-l-2 border-gray-600 bg-gray-900/60 px-3 py-2 text-sm '
            + 'whitespace-pre-wrap break-words text-gray-400'
          }
        >
          {quote}
        </blockquote>
      )}
    </FormModal>
  );
}
