// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';

import { GoogleAnalytics } from '@next/third-parties/google';

import { isSharedPostPath } from '@/utils/post-share';

import type { JSX } from 'react';


/**
 * アクセス解析を読み込む。
 *
 * 限定共有のページの URL はトークンを含み、アクセス解析に送信すると記録に残るため、限定共有のページを開いた場合は読み込まない。
 * 読み込んだ後は「戻る」などで表示したページの URL も送信されるため、別のページに移動しても、再読み込みするまでは読み込まない。
 *
 * @returns アクセス解析のスクリプト。読み込まない場合は `null`
 */
export default function Analytics(): JSX.Element | null {
  const pathname = usePathname();
  const [isEnabled] = useState(() => !isSharedPostPath(pathname));
  return isEnabled ? <GoogleAnalytics gaId="G-3N7LJC8NB4" /> : null;
}
