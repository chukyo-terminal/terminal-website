// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useId, useState } from 'react';

import { ViewModeSwitch } from '@/components/elements/view-mode-switch';
import { bioMarkdownIt } from '@/lib/markdown-it';
import { useMediaQuery } from '@/utils/use-media-query';
import '@/styles/markdown.css';

import { BIO_MAX_LENGTH } from '../_lib/profile';

import type { JSX, MouseEvent } from 'react';
import type { ViewMode } from '@/components/elements/view-mode-switch';


/**
 * プレビュー内のリンクで編集中の画面から移動してしまわないよう、別のタブで開く。
 *
 * @param event - クリックイベント
 */
function openLinkInNewTab(event: MouseEvent<HTMLDivElement>): void {
  const anchor = event.target instanceof Element ? event.target.closest('a') : null;
  if (anchor) {
    event.preventDefault();
    globalThis.open(anchor.href, '_blank', 'noopener,noreferrer');
  }
}


/**
 * 自己紹介（Markdown形式）の入力欄。記事の編集画面と同じように、隣にプレビューを表示する。
 *
 * @param properties - プロパティ
 * @returns 入力欄
 */
export default function BioField({ value, disabled, onChange }: {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}): JSX.Element {
  const labelId = useId();
  const isDesktop = useMediaQuery('(min-width: 768px)', true);
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  // 画面幅が狭い場合は、並べて表示できない
  const effectiveViewMode: ViewMode = viewMode === 'split' && !isDesktop ? 'edit' : viewMode;

  return (
    <div className="flex flex-col gap-1">
      <span id={labelId} className="text-sm font-medium">自己紹介</span>
      <div
        className={
          'flex h-80 min-h-48 resize-y flex-col overflow-hidden rounded border border-gray-600 bg-gray-900 '
          + 'has-[textarea:focus]:ring-2 has-[textarea:focus]:ring-emerald-500'
        }
      >
        <div className="flex justify-end border-b border-gray-700 bg-gray-800/60 px-2 py-1">
          <ViewModeSwitch viewMode={effectiveViewMode} onChange={setViewMode} />
        </div>
        <div className="flex min-h-0 flex-1">
          <textarea
            name="bio"
            aria-labelledby={labelId}
            value={value}
            maxLength={BIO_MAX_LENGTH}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
            className={
              'min-w-0 flex-1 resize-none px-3 py-2 text-sm leading-relaxed text-gray-100 focus:outline-none '
              + (effectiveViewMode === 'preview' ? 'hidden' : '')
            }
          />
          {effectiveViewMode !== 'edit' && (
            <div
              role="region"
              aria-label="プレビュー"
              onClick={openLinkInNewTab}
              className={
                'min-w-0 flex-1 overflow-y-auto px-3 py-2 '
                + (effectiveViewMode === 'split' ? 'border-l border-gray-700' : '')
              }
            >
              <div
                className="markdown-body text-sm text-gray-300"
                // HTML を使用できない設定で変換するため、無害化は不要
                dangerouslySetInnerHTML={{ __html: bioMarkdownIt.render(value) }}
              />
            </div>
          )}
        </div>
      </div>
      <span className="flex flex-wrap justify-between gap-x-4 text-xs text-gray-400">
        <span>Markdown形式（HTMLは使用できません）</span>
        <span className="tabular-nums">{value.length} / {BIO_MAX_LENGTH}</span>
      </span>
    </div>
  );
}
