// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import Image from 'next/image';

import LogoImage from '@/public/logo.svg';

import type { JSX } from 'react';


/**
 * サークルのロゴ。
 *
 * @param properties - プロパティ（`className` で表示する大きさを指定する）
 * @returns ロゴの要素
 */
export default function Logo({ className }: { className: string }): JSX.Element {
  return <Image src={LogoImage} alt="Terminal" className={className} loading="eager" />;
}
