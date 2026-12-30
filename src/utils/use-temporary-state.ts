// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { useEffect, useState } from 'react';

import type { Dispatch, SetStateAction } from 'react';


/**
 * 設定してから一定時間が経つと `null` に戻る状態（操作結果の通知など）。
 *
 * @param duration - 値を保つ時間（ms）
 * @returns 現在の値と、値を設定する関数
 */
export function useTemporaryState<T>(duration: number): [T | null, Dispatch<SetStateAction<T | null>>] {
  const [value, setValue] = useState<T | null>(null);

  useEffect(() => {
    if (value === null) {
      return;
    }
    const timer = setTimeout(() => setValue(null), duration);
    return () => clearTimeout(timer);
  }, [value, duration]);

  return [value, setValue];
}
