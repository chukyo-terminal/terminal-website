#!/bin/bash
# 管理画面のログインに使う、開発用の cut-auth (LDAP と KDC) を起動する。Dev Container の外 (Docker を使えるホスト) で実行する。
#   .devcontainer/cut-auth.sh        起動し、開発用の会員と keytab を用意する (何度実行してもよい)
#   .devcontainer/cut-auth.sh down   データごと削除する
# 親ディレクトリに cut-auth が必要 (別の場所にある場合は CUT_AUTH_DIR で指定する)。
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
cut_auth=$(cd "${CUT_AUTH_DIR:-$here/../../cut-auth}" && pwd)
state=$here/.cut-auth
# サイトを開くときのホスト名 (NEXTAUTH_URL のホスト名)
site_host=${SITE_HOST:-localhost}
# 開発用の会員のパスワード (全員同じ)
password=terminal-website-dev

export CERTS_DIR=$state/certs
# アプリのコンテナと同じネットワークに参加させる
export DEV_NETWORK=${DEV_NETWORK:-terminal-website_devcontainer_app-network}
# ホストのブラウザ用に KDC を公開するポート
export DEV_KDC_PORT=${DEV_KDC_PORT:-8088}
dc() {
    docker compose -p "${DEV_PROJECT:-terminal-website-cut-auth}" --env-file "$state/.env" \
        -f "$cut_auth/compose.yaml" -f "$here/cut-auth.compose.yaml" "$@"
}

if [ "${1:-}" = down ]; then
    dc down -v
    rm -rf "$state"
    exit
fi

docker network inspect "$DEV_NETWORK" >/dev/null 2>&1 \
    || { echo "先に Dev Container を起動してください (ネットワーク $DEV_NETWORK がありません)" >&2; exit 1; }
"$cut_auth/scripts/setup.sh" "$state"
dc up -d --build --wait ldap kdc kadmin

PEOPLE=ou=people,dc=cut,dc=gr,dc=jp
LDAPI=ldapi://%2Fdata%2Frun%2Fslapd-localhost.socket
# member <会員 ID> <氏名> <学籍番号> <在籍状況>: 会員がなければ追加し、Kerberos の鍵を作る
member() {
    ! dc exec -T ldap ldapsearch -Q -Y EXTERNAL -H "$LDAPI" -b "uid=$1,$PEOPLE" -s base dn >/dev/null 2>&1 || return 0
    dc exec -T ldap ldapadd -Q -Y EXTERNAL -H "$LDAPI" >/dev/null <<LDIF
dn: uid=$1,$PEOPLE
objectClass: top
objectClass: inetOrgPerson
objectClass: schacLinkageIdentifiers
objectClass: affiliationRecord
objectClass: cutMember
uid: $1
cn;lang-ja: $2
sn;lang-ja: ${2%% *}
mail: member$1@example.com
schacPersonalUniqueCode: urn:schac:personalUniqueCode:jp:studentId:chukyo-u.ac.jp:$3
affiliationStartDate: 20260401000000+0900
cutMembershipStatus: $4
LDIF
    printf '%s\n%s\n' "$password" "$password" | dc exec -T kadmin member enable "$1" >/dev/null 2>&1
    echo "会員を追加しました: $1 ($2・${3^^}・$4)"
}
member 1 "開発 一郎" t999901 active
member 2 "開発 二郎" t999902 active
member 3 "開発 三郎" t999903 active

# サイトの principal の keytab。鍵を作り直すと前の keytab は使えなくなるので、ないときだけ作る
if [ ! -s "$state/http.keytab" ]; then
    kadmin() { dc exec -T kadmin kadmin.local -r CUT.GR.JP "$@" >/dev/null 2>&1; }
    kadmin add_principal -randkey "HTTP/$site_host" || true
    dc exec -T kadmin rm -f /tmp/http.keytab
    kadmin ktadd -k /tmp/http.keytab "HTTP/$site_host"
    (umask 077; dc exec -T kadmin cat /tmp/http.keytab >"$state/http.keytab")
    dc exec -T kadmin rm /tmp/http.keytab
fi

# ホストの kinit とブラウザ用の設定
cat >"$state/krb5.conf" <<CONF
[libdefaults]
  default_realm = CUT.GR.JP
  dns_lookup_kdc = false
  dns_canonicalize_hostname = false
  rdns = false
  qualify_shortname = ""
[realms]
  CUT.GR.JP = {
    kdc = 127.0.0.1:$DEV_KDC_PORT
  }
CONF

cat <<MESSAGE
起動しました。
  .env の LDAP_PASSWORD: $(sed -n 's/^LDAP_WEBSITE_PASSWORD=//p' "$state/.env")
  会員 ID: 1・2・3 (学籍番号 T999901・T999902・T999903)、パスワード: $password
MESSAGE
