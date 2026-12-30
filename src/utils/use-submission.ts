// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { useState } from 'react';


/**
 * フォームの送信処理の状態を管理する。
 *
 * 成功した場合は、フォームが閉じるまで（画面が移動するまで）操作できないよう、送信中のままにする。
 *
 * @returns 送信中かどうか、エラーメッセージ、送信処理を実行する関数
 */
export function useSubmission(): {
  isSubmitting: boolean;
  error: string | null;
  setError: (error: string | null) => void;
  submit: (action: () => Promise<string | null>, fallback: string) => Promise<void>;
} {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * 送信処理を実行する。失敗した場合はエラーメッセージを表示する。
   *
   * @param action - 送信処理。失敗した場合はエラーメッセージを返す
   * @param fallback - 想定外のエラーの場合のメッセージ
   */
  async function submit(action: () => Promise<string | null>, fallback: string): Promise<void> {
    if (isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const message = await action();
      if (message !== null) {
        setError(message);
        setIsSubmitting(false);
      }
    } catch (e) {
      console.error(fallback, e);
      setError(fallback);
      setIsSubmitting(false);
    }
  }

  return { isSubmitting, error, setError, submit };
}
