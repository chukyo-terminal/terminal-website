#!/bin/bash
# SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>
# 開発用のサンプルデータ (seed.sql) を DB に投入する。Dev Container の中で実行する。
# テーブルを作成した後 (pnpm drz:push) なら何度でも実行でき、サンプルデータは最初の状態に戻る。
set -euo pipefail

PGPASSWORD=${DATABASE_PASSWORD:-postgres} psql -q -X --single-transaction -v ON_ERROR_STOP=1 \
    -h "${DATABASE_HOST:-postgres}" -p "${DATABASE_PORT:-5432}" \
    -U "${DATABASE_USER:-postgres}" -d "${DATABASE_NAME:-postgres}" \
    -f "$(dirname "$0")/seed.sql" >/dev/null
echo "サンプルデータを投入しました。"
