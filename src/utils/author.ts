// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

/**
 * 著者のプロフィールページのパスを返す。
 *
 * @param authorId - 著者のユーザーID
 * @returns サイト内のパス
 */
export const getAuthorPath = (authorId: number): string => `/authors/${authorId}`;
