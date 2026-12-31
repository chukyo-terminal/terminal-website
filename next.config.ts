import { execFileSync } from 'node:child_process';

import type { NextConfig } from 'next';


/**
 * 最終コミットの年（日本標準時）を返す。
 *
 * @returns 年。Git の履歴を参照できない場合は、現在の年
 */
function getLastCommitYear(): string {
  try {
    const year = execFileSync('git', ['log', '-1', '--date=format-local:%Y', '--format=%cd'], {
      encoding: 'utf8',
      env: { ...process.env, TZ: 'Asia/Tokyo' },
    }).trim();
    if (/^\d{4}$/.test(year)) {
      return year;
    }
  } catch {
    // Git がない場合や、リポジトリの外でビルドした場合は、下の値を使う
  }
  console.warn('Failed to get the last commit year. Using the current year instead.');
  return new Intl.DateTimeFormat('en', { timeZone: 'Asia/Tokyo', year: 'numeric' }).format(new Date());
}


export default {
  reactStrictMode: true,
  output: 'standalone',

  // ビルド時に埋め込む環境変数
  env: {
    LAST_COMMIT_YEAR: getLastCommitYear(),
  },

  typescript: {
    ignoreBuildErrors: false,
  },

  images: {
    unoptimized: false,
  },

  // ネイティブモジュールを含むため、バンドルしない
  serverExternalPackages: ['kerberos'],

  experimental: {
    webpackBuildWorker: true,
    parallelServerBuildTraces: true,
    parallelServerCompiles: true,
    // 画像のアップロード（Server Action）で受け付けるリクエストの大きさの上限。
    // アップロードできるファイルの最大サイズ（`src/utils/images.ts` の `MAX_IMAGE_FILE_SIZE`、10MB）に、送信時の余白を加えた値にする
    serverActions: {
      bodySizeLimit: '11mb',
    },
    // Proxy（管理画面の認証）を通るリクエストは、この大きさまでしか読み込まれないため、Server Action の上限に合わせる
    proxyClientMaxBodySize: '11mb',
  },
} satisfies NextConfig;
