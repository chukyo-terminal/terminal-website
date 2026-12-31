// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

// `licenses.mjs` はビルド時に生成され、Git では管理しない。生成前でも型を確認できるように、型だけをここで宣言する


/**
 * 本番環境で使用しているOSSのパッケージ。
 */
export type LicensedPackage = {
  name: string;
  version: string;
  /** ライセンス名（package.json に記載がない場合は `Unknown`） */
  license: string;
  /** ライセンスの全文（パッケージに含まれず、ライセンス名からも補えない場合は `undefined`） */
  licenseText?: string;
  /** NOTICE ファイルの内容 */
  noticeText?: string;
  /** 著作者の表示など、全文に添える文 */
  additionalText?: string;
};


export const packages: readonly LicensedPackage[];
