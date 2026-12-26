'use client';

import { useEffect, useState } from 'react';

import { Check, CircleAlert, Copy } from 'lucide-react';

import type { JSX } from 'react';


/**
 * コピーした結果を表示しておく時間（ms）。
 */
const COPY_FEEDBACK_DURATION = 2000;


/**
 * テキストをクリップボードにコピーするボタン。コピーした結果を一定時間表示する。
 *
 * @param properties - プロパティ
 * @returns ボタン
 */
export default function CopyButton({
  text,
  label,
  isIconOnly = false,
  className,
}: {
  /** コピーするテキスト */
  text: string | (() => string);
  label: string;
  /** アイコンだけを表示するかどうか（ラベルはツールチップとスクリーンリーダー用に使う） */
  isIconOnly?: boolean;
  className: string;
}): JSX.Element {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);

  useEffect(() => {
    if (!result) {
      return;
    }
    const timer = setTimeout(() => setResult(null), COPY_FEEDBACK_DURATION);
    return () => clearTimeout(timer);
  }, [result]);

  const currentLabel = { copied: 'コピーしました', failed: 'コピーできませんでした', none: label }[result ?? 'none'];
  const Icon = result === 'copied' ? Check : (result === 'failed' ? CircleAlert : Copy);
  const iconColor = { copied: 'text-emerald-400', failed: 'text-red-400', none: '' }[result ?? 'none'];

  return (
    <button
      type="button"
      title={currentLabel}
      aria-label={isIconOnly ? currentLabel : undefined}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(typeof text === 'function' ? text() : text);
          setResult('copied');
        } catch (e) {
          console.error('Failed to copy:', e);
          setResult('failed');
        }
      }}
      className={className}
    >
      <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} aria-hidden />
      {!isIconOnly && <span aria-live="polite">{currentLabel}</span>}
    </button>
  );
}
