#!/bin/bash
# SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>
# 管理画面のログインに使う、開発用の cut-auth (LDAP と KDC) を起動する。Dev Container の外 (Docker を使えるホスト) で実行する。
#   .devcontainer/cut-auth.sh        起動し、開発用の会員・組織と keytab を用意する (何度実行してもよい)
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
ORGANIZATION=ou=organization,dc=cut,dc=gr,dc=jp
LDAPI=ldapi://%2Fdata%2Frun%2Fslapd-localhost.socket
existing=$(dc exec -T ldap ldapsearch -Q -LLL -o ldif-wrap=no -Y EXTERNAL -H "$LDAPI" -b dc=cut,dc=gr,dc=jp dn </dev/null)
exists() { grep -qixF "dn: $1" <<<"$existing"; }
add() { dc exec -T ldap ldapadd -Q -Y EXTERNAL -H "$LDAPI" >/dev/null; }
# member <会員 ID> <氏名> <学籍番号> <在籍状況>: 会員がなければ追加し、Kerberos の鍵を作る
member() {
    ! exists "uid=$1,$PEOPLE" || return 0
    add <<LDIF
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
member 4 "開発 四郎" t999904 active
member 5 "開発 五郎" t999905 active
member 6 "開発 六郎" t999906 active
member 7 "開発 七郎" t999907 active
member 8 "開発 八郎" t999908 active
member 9 "開発 九郎" t999909 active
member 10 "開発 十郎" t999910 active
member 11 "開発 一般" t999911 active
member 12 "開発 休眠" t999912 inactive
member 13 "開発 制限" t999913 restricted
# ログインできないことを確かめるための、退会した会員
member 14 "開発 退会" t999914 withdrawn

# department <DN> <名前>: 部署がなければ追加する。以下、DN は ou=organization からの相対 DN
department() {
    ! exists "$1,$ORGANIZATION" || return 0
    local ou=${1%%,*}
    add <<LDIF
dn: $1,$ORGANIZATION
objectClass: top
objectClass: organizationalUnit
ou: ${ou#*=}
ou;lang-ja: $2
LDIF
}
# role <DN> <名前> <在任者の会員 ID (空席なら空)> [上位の役職の DN] [代理元の役職の DN]: 役職がなければ追加する
role() {
    ! exists "$1,$ORGANIZATION" || return 0
    local cn=${1%%,*}
    add <<LDIF
dn: $1,$ORGANIZATION
objectClass: top
objectClass: organizationalRole
objectClass: organizationalRoleRelation
cn: ${cn#*=}
cn;lang-ja: $2${3:+
roleOccupant: uid=$3,$PEOPLE}${4:+
superiorRole: $4,$ORGANIZATION}${5:+
deputyOfRole: $5,$ORGANIZATION}
LDIF
}
# group <DN> <メンバーの DN>...: グループがなければ追加する
group() {
    ! exists "$1,$ORGANIZATION" || return 0
    local cn=${1%%,*}
    add <<LDIF
dn: $1,$ORGANIZATION
objectClass: top
objectClass: groupOfNames
cn: ${cn#*=}
$(printf 'member: %s\n' "${@:2}")
LDIF
}
development=ou=development-bur
system=ou=system-development-div,$development
general=ou=general-affairs-bur
relations=ou=public-relations-div,$general
website=ou=official-website-operations-tm,$relations
executive=ou=executive-ctte,cn=board
audit=ou=audit-ctte,cn=board
department "$development" 開発局
role "cn=director,$development" 局長 6
department "$system" システム開発課
role "cn=chief,$system" 課長 2
role "cn=deputy-chief,$system" 副課長 7 "cn=chief,$system" "cn=chief,$system"
group "cn=members,$system" "uid=3,$PEOPLE"
department "$general" 総務局
role "cn=director,$general" 局長 10
department "$relations" 広報課
role "cn=chief,$relations" 課長 ""
department "$website" 公式サイト運用班
role "cn=leader,$website" 班長 ""
group "cn=members,$website" "uid=8,$PEOPLE"
group cn=board "cn=director,$development,$ORGANIZATION" "cn=director,$general,$ORGANIZATION"
department "$executive" 執行委員会
role "cn=president,$executive" 会長 1
role "cn=vice-president,$executive" 副会長 4 "cn=president,$executive" "cn=president,$executive"
role "cn=legal-manager,$executive" 法務 5 "cn=vice-president,$executive"
department "$audit" 監査委員会
role "cn=operational-auditor,$audit" 運営監査 9

# 著者のプロフィールページに表示する、連携したアカウント。cutExternalAccount は CluVela が追加する属性なので、
# cut-auth の LDAP にはスキーマと、公式サイトが読み取る権限を足す (docs/cut-auth.md)
modify() { dc exec -T ldap ldapmodify -Q -Y EXTERNAL -H "$LDAPI" >/dev/null; }
search() { dc exec -T ldap ldapsearch -Q -LLL -o ldif-wrap=no -Y EXTERNAL -H "$LDAPI" "$@" </dev/null; }
# (grep -q に直接パイプすると、pipefail では先に終了した grep のせいで失敗になることがある)
if ! grep -qF "NAME 'cutExternalAccount'" <<<"$(search -b cn=schema -s base attributeTypes)"; then
    modify <<LDIF
dn: cn=schema
changetype: modify
add: attributeTypes
attributeTypes: ( 1.3.6.1.4.1.66696.1.4.1.1 NAME 'cutExternalAccount' DESC 'Linked account of an external service: <provider>:<id> <JSON>' EQUALITY caseExactMatch SUBSTR caseExactSubstringsMatch SYNTAX 1.3.6.1.4.1.1466.115.121.1.15 X-ORIGIN 'Chukyo University Terminal' )
-
add: objectClasses
objectClasses: ( 1.3.6.1.4.1.66696.1.4.2.1 NAME 'cutExternalAccountHolder' DESC 'An entry that has linked accounts of external services' SUP top AUXILIARY MAY cutExternalAccount X-ORIGIN 'Chukyo University Terminal' )
LDIF
fi
acl_name="terminal-website: external accounts"
if ! grep -qF "$acl_name" <<<"$(search -b "$PEOPLE" -s base aci)"; then
    modify <<LDIF
dn: $PEOPLE
changetype: modify
add: aci
aci: (targetattr="cutExternalAccount")(version 3.0; acl "$acl_name"; allow (read,search,compare) userdn="ldap:///uid=website,ou=services,dc=cut,dc=gr,dc=jp";)
LDIF
fi
# link <会員 ID> <Twitter のユーザー名> <GitHub のユーザー名>: 連携したアカウントがなければ追加する
link() {
    ! grep -q '^cutExternalAccount:' <<<"$(search -b "uid=$1,$PEOPLE" -s base cutExternalAccount)" || return 0
    modify <<LDIF
dn: uid=$1,$PEOPLE
changetype: modify
add: objectClass
objectClass: cutExternalAccountHolder
-
add: cutExternalAccount
cutExternalAccount: twitter:$1 {"displayName":"$2"}
cutExternalAccount: github:$1 {"displayName":"$3"}
LDIF
}
link 1 cut_dev_sample1 cut-dev-sample-1
link 3 cut_dev_sample3 cut-dev-sample-3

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
  会員 ID: 1〜14 (学籍番号 T999901〜T999914)、パスワード: $password
    役員: 1 会長・4 副会長・5 法務・6 開発局長・9 運営監査・10 総務局長
    公式サイト運用班: 8
    システム開発課: 2 課長・7 副課長・3 所属会員 (役員でも運用班でもない)
    所属・役職なし: 11 活動会員・12 休眠会員・13 制限会員・14 退会 (ログインできない)
MESSAGE
