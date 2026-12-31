# Terminal公式サイト

[![Build](https://github.com/chukyo-terminal/terminal-website/actions/workflows/build.yaml/badge.svg)](https://github.com/chukyo-terminal/terminal-website/actions/workflows/build.yaml)
[![Test](https://github.com/chukyo-terminal/terminal-website/actions/workflows/test.yaml/badge.svg)](https://github.com/chukyo-terminal/terminal-website/actions/workflows/test.yaml)
[![Coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fchukyo-terminal%2Fterminal-website%2Fbadges%2Fcoverage.json)](https://github.com/chukyo-terminal/terminal-website/actions/workflows/test.yaml)  
![Next.js](https://img.shields.io/badge/-Next.js-000000.svg?logo=next.js&style=for-the-badge)
![TailwindCSS](https://img.shields.io/badge/-TailwindCSS-000000.svg?logo=tailwindcss&style=for-the-badge)
![React](https://img.shields.io/badge/-React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/-TypeScript-000000.svg?style=for-the-badge&logo=typescript&logoColor=61DAFB)
![PostgreSQL](https://img.shields.io/badge/-Postgresql-336791.svg?logo=postgresql&style=for-the-badge&logoColor=white)
![Valkey](https://img.shields.io/badge/-Valkey-475569.svg?style=for-the-badge)

中京大学プログラミングサークルTerminal (CuT) の公式サイト


## 技術スタック

| 分類 | 使っているもの |
| ---- | -------------- |
| 言語 | [TypeScript](https://www.typescriptlang.org/) |
| 画面とサーバー | [Next.js](https://nextjs.org/docs) ([React](https://ja.react.dev/learn)) |
| デザイン | [Tailwind CSS](https://tailwindcss.com/) |
| データベース | [PostgreSQL](https://www.postgresql.org/), [Drizzle ORM](https://orm.drizzle.team/), [Valkey](https://valkey.io/) (一時的なデータ) |
| 実行環境 | [Node.js](https://nodejs.org/ja), [Docker](https://www.docker.com/) |


## ディレクトリ構成

### `/`

| パス            | 概要 |
| --------------- | ---- |
| `.devcontainer` | 開発環境 (Dev Container) の設定 |
| `.github`       | GitHub 関連ファイル |
| `docs`          | 資料 |
| `drizzle`       | データベースのマイグレーション (Drizzle が自動生成) |
| `public`        | 画像などの静的ファイル |
| `scripts`       | ビルド前に実行するスクリプト |
| `src`           | ソースコード |

### `/src`

| パス                 | 概要 |
| -------------------- | ---- |
| `app`                | ページと API |
| `components`         | 画面の部品。`elements` (ボタンなどの小さな部品)、`sections` (ページの一部分)、`layouts` (ヘッダーなど) |
| `db`                 | データベースのスキーマ (テーブルの定義) |
| `generated`          | ビルド時に自動で生成されるファイル |
| `lib`                | 外部パッケージに関連するコード |
| `styles`             | フォントと共通のスタイル |
| `utils`              | 日付の変換など、便利な関数 |
| `instrumentation.ts` | サーバーの起動時に実行する処理 |
| `proxy.ts`           | ページを開く前に実行する処理 (管理画面のログインの確認など) |


## 詳細情報

### 環境変数

開発環境の `.env` は、`.env.devcontainer.sample` から作成します。

本番環境では、`.env.sample` を `.env` として、`compose.override.yaml.sample` を `compose.override.yaml` としてコピーし、適切な値を入力します。

### 管理画面の開発

管理画面のログインには、会員の認証基盤 [cut-auth](https://github.com/chukyo-terminal/cut-auth) (サークルのメンバーのみ閲覧可) が必要です。
ローカルに `terminal-website` と `cut-auth` を並べて clone してから、<kbd>F1</kbd> → `Dev Containers: Reopen in Container` で開いてください。Windows では WSL の中に clone します。  
続きの手順は [docs/cut-auth.md](docs/cut-auth.md#開発環境) を参照してください。
