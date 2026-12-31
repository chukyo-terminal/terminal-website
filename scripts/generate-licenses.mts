// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

// クレジットのページに表示するOSSライセンスの一覧（`src/generated/licenses.mjs`）を生成する。
// `pnpm dev` と `pnpm build` の前に自動で実行される

import { writeFile } from 'node:fs/promises';

import { getDependencies, resolveLicensesBestEffort } from '@quantco/pnpm-licenses';


const OUTPUT_FILE = new URL('../src/generated/licenses.mjs', import.meta.url);

const dependencies = await getDependencies(
  { prod: true },
  { stdin: false, inputFile: undefined, stdout: true, outputFile: undefined },
);
const { successful } = await resolveLicensesBestEffort(dependencies);

// ライセンスの全文が見つからなかったパッケージは `successful` に含まれないため、全文なしで一覧に残す
const resolved = new Map(successful.map((dependency) => [`${dependency.name}@${dependency.version}`, dependency]));
const packages = dependencies
  .map(({ name, version, license }) => {
    const { licenseText, noticeText, additionalText } = resolved.get(`${name}@${version}`) ?? {};
    return { name, version, license, licenseText, noticeText, additionalText };
  })
  .toSorted((a, b) => a.name.localeCompare(b.name, 'en') || a.version.localeCompare(b.version, 'en'));

await writeFile(OUTPUT_FILE, `export const packages = ${JSON.stringify(packages, null, 2)};\n`);
console.log(`OSSライセンスの一覧を生成しました（${packages.length}件、うち全文なし${packages.length - resolved.size}件）`);
