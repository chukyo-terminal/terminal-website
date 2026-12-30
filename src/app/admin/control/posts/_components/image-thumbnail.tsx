// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import Image from 'next/image';

import { getImagePath } from '@/utils/images';

import type { CSSProperties, JSX } from 'react';
import type { ManagedImage } from '@/utils/images';


/**
 * 透過した画像を見やすくするための、市松模様の背景。
 */
export const CHECKERBOARD_STYLE: CSSProperties = {
  backgroundColor: '#111827',
  backgroundImage: 'conic-gradient(#1f2937 25%, transparent 0 50%, #1f2937 0 75%, transparent 0)',
  backgroundSize: '16px 16px',
};


/**
 * 画像のサムネイル。親要素（`relative`）いっぱいに表示する。
 *
 * @param properties - プロパティ
 * @returns サムネイル
 */
export default function ImageThumbnail({ image, sizes, className = '' }: {
  image: Pick<ManagedImage, 'id' | 'mimeType'>;
  /** 表示幅（`next/image` の `sizes`） */
  sizes: string;
  className?: string;
}): JSX.Element {
  return (
    <Image
      src={getImagePath(image.id)}
      alt=""
      fill
      sizes={sizes}
      // GIF（アニメーションの可能性がある）は最適化できないため、そのまま表示する
      unoptimized={image.mimeType === 'image/gif'}
      draggable={false}
      className={`object-cover ${className}`}
    />
  );
}
