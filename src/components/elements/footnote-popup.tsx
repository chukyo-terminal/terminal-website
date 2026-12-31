// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useEffect, useRef } from 'react';

import type { FocusEvent, JSX, PointerEvent, ReactNode } from 'react';


/**
 * 注釈のリンクにポインターを合わせてから、内容を表示するまでの時間（ms）。
 */
const SHOW_DELAY = 100;


/**
 * ポインターが離れてから、内容を閉じるまでの時間（ms）。この間に、表示した内容の上へポインターを移動できる。
 */
const HIDE_DELAY = 250;


/**
 * 注釈のリンクとの間隔、および画面の端との最小の間隔（px）。
 */
const GAP = 8;


/**
 * 本文中の注釈のリンクにポインターを合わせたとき（またはキーボードでフォーカスしたとき）に、注釈の内容を表示する。
 *
 * タッチ操作では表示せず、リンクとして本文の末尾へ移動する。注釈から本文に戻るリンクは、直前に押した位置へ戻る。
 *
 * @param properties - プロパティ
 * @returns 本文と、注釈の内容を表示するポップアップ
 */
export default function FootnotePopup({ children }: {
  /** Markdown から変換した本文 */
  children: ReactNode;
}): JSX.Element {
  const containerReference = useRef<HTMLDivElement>(null);
  const popupReference = useRef<HTMLDivElement>(null);
  const linkReference = useRef<Element | null>(null);
  const timerReference = useRef<ReturnType<typeof setTimeout>>(undefined);

  const hide = (): void => {
    clearTimeout(timerReference.current);
    linkReference.current = null;
    popupReference.current?.hidePopover();
  };

  /**
   * 注釈のリンクに対応する、本文の末尾の注釈を探す。
   *
   * @param link - 注釈のリンク
   * @returns 注釈の要素
   */
  const findItem = (link: Element): Element | null => {
    const id = link.getAttribute('href')?.slice(1);
    return (id && containerReference.current?.querySelector(`#${CSS.escape(id)}`)) || null;
  };

  const show = (link: Element): void => {
    const popup = popupReference.current;
    const item = findItem(link);
    if (!popup || !item || !link.isConnected) {
      return;
    }

    // 本文に戻るリンクと、本文と重複する ID は取り除く
    const content = item.cloneNode(true) as Element;
    for (const element of content.querySelectorAll('.footnote-backref')) {
      element.remove();
    }
    for (const element of content.querySelectorAll('[id]')) {
      element.removeAttribute('id');
    }
    // 内容がまだ書かれていない場合は、空の枠を表示しない
    if (content.textContent.trim() === '' && !content.querySelector('img, video, audio, iframe, svg')) {
      hide();
      return;
    }
    popup.replaceChildren(...content.childNodes);
    popup.scrollTop = 0;
    popup.showPopover();
    linkReference.current = link;

    // リンクの上に表示する。収まらない場合は下に表示する
    const rect = link.getBoundingClientRect();
    const top = rect.top - popup.offsetHeight - GAP;
    const maxLeft = document.documentElement.clientWidth - popup.offsetWidth - GAP;
    popup.style.top = `${top >= GAP ? top : rect.bottom + GAP}px`;
    popup.style.left = `${Math.max(GAP, Math.min(rect.left, maxLeft))}px`;
  };

  const scheduleHide = (): void => {
    clearTimeout(timerReference.current);
    timerReference.current = setTimeout(hide, HIDE_DELAY);
  };

  /**
   * 本文中の注釈のリンクを探す（ポップアップ内のリンクは対象にしない）。
   *
   * @param target - イベントが発生した要素
   * @returns 注釈のリンク
   */
  const findLink = (target: EventTarget): Element | null => (
    target instanceof Element && !popupReference.current?.contains(target)
      ? target.closest('.footnote-ref a')
      : null
  );

  const handlePointerOver = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.pointerType === 'touch') {
      return;
    }
    const link = findLink(event.target);
    if (link && link !== linkReference.current) {
      clearTimeout(timerReference.current);
      timerReference.current = setTimeout(() => show(link), SHOW_DELAY);
    } else if (link || popupReference.current?.contains(event.target as Node)) {
      clearTimeout(timerReference.current);
    } else {
      scheduleHide();
    }
  };

  const handleFocus = (event: FocusEvent<HTMLDivElement>): void => {
    const link = findLink(event.target);
    if (link?.matches(':focus-visible')) {
      clearTimeout(timerReference.current);
      show(link);
    }
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && linkReference.current) {
        // 1回の操作で、全画面表示やダイアログまで閉じないようにする
        event.preventDefault();
        event.stopPropagation();
        hide();
      }
    };
    // 画面に固定して表示しているため、スクロールしたら閉じる（ポップアップ内のスクロールを除く）
    const handleScroll = (event: Event): void => {
      if (linkReference.current && !popupReference.current?.contains(event.target as Node)) {
        hide();
      }
    };
    document.addEventListener('keydown', handleKeyDown, { capture: true });
    document.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    return () => {
      clearTimeout(timerReference.current);
      document.removeEventListener('keydown', handleKeyDown, { capture: true });
      document.removeEventListener('scroll', handleScroll, { capture: true });
    };
  }, []);

  return (
    <div
      ref={containerReference}
      onPointerOver={handlePointerOver}
      onPointerLeave={scheduleHide}
      onFocus={handleFocus}
      onBlur={scheduleHide}
      onClick={(event) => {
        const link = findLink(event.target);
        if (link) {
          // 同じ注釈を複数回参照している場合に、押した位置へ戻れるようにする
          findItem(link)?.querySelector('.footnote-backref')?.setAttribute('href', `#${link.id}`);
          hide();
        }
      }}
    >
      {children}
      {/* 全画面表示やダイアログの中でも最前面に表示できるよう、popover を使う */}
      <div ref={popupReference} popover="manual" className="markdown-body footnote-popup" />
    </div>
  );
}
