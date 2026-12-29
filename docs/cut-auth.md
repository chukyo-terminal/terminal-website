# cut-auth への接続

管理画面のログインには、会員の認証基盤 [cut-auth](https://github.com/chukyo-terminal/cut-auth) を使う。対応しているのは Kerberos のチケット (SPNEGO) だけで、パスワードの入力欄や OpenID Connect・SAML でのログインはない。

## 仕組み

1. 未ログインで `/admin/control` 以下を開くと、`/admin/login` に転送する。
2. `/admin/login` は、ブラウザに `HTTP/<サイトのホスト名>` 宛てのチケットを要求し、keytab の鍵で検証する (KDC には接続しない)。
3. LDAP の `krbPrincipalName` で会員を探し、会員の情報を `users` テーブルに保存する。
4. 管理画面を利用できるユーザーなら、セッション (4 時間) を開始して、開こうとしたページに戻す。

利用できるのは、次の両方を満たす会員だけ。判定は `src/lib/account.ts` の `findAccount` で行い、ページの表示と操作のたびに確かめる。

- 在籍状況が `active`・`inactive`・`restricted`
- 上級管理者の画面で一般管理者として登録されていて、ログインを拒否されていない

ログアウトしても、チケットが残っている間は、管理画面を開き直すと再びログインする。

## 権限

管理画面でできることは、LDAP の `ou=organization` にある役職と所属で決まる。このサイトには保存しない。判定は `src/lib/organization.ts` と `src/lib/auth.ts` で行う。

| | 対象 | できること |
| --- | --- | --- |
| 管理者 | 役員、またはサイト運用部署の会員 | すべての管理機能 |
| 会員 | 上記以外の在籍中の会員 | 自分の記事の執筆、画像のアップロード、他の人の記事と画像の閲覧 |

- 役員は、役員会 (`cn=board`) の配下の役職か、役員会の `member` に挙がった役職 (各局の局長) の在任者。CluVela の判定と同じ。
- サイト運用部署は、`.env` の `LDAP_SITE_DEPARTMENT` に、基点 (`dc=cut,dc=gr,dc=jp`) からの相対 DN で指定する。配下の部署を含め、所属会員 (`cn=members` の `member`) と役職の在任者が対象になる。指定しない場合は、役員だけが管理者になる。
- 公開済みの記事のスラッグ・非公開設定・タグは、保存するとすぐに公開ページに反映されるため、管理者だけが変更できる。
- 操作 (Server Action) のたびに LDAP を読んで確かめる。ページの表示では、読んだ結果を 60 秒間使い回す。
- LDAP を読めない間は、誰も管理者として扱わない (自分の記事の執筆は続けられる)。

## 会員の情報の同期

`users` の会員 ID (`member_id`)・CU_ID・氏名・メールアドレス・在籍状況は LDAP の写しで、ログイン時と `LDAP_SYNC_INTERVAL` 秒ごと (既定 300) に上書きする。管理画面で氏名やメールアドレスを変えても、次の同期で LDAP の値に戻る。

- ほかのテーブルは、これまでどおり `users.id` を参照する。
- 会員 ID のないユーザー (移行前のユーザーと、追加したばかりのユーザー) は、CU_ID で会員を探して対応付ける。対応付けた後は会員 ID だけで照合する。
- LDAP から会員がいなくなっても、投稿などを残すためユーザーは削除しない (ログインはできなくなる)。

## 設定

1. cut-auth のディレクトリで、サイトの principal と keytab を作る。

   ```sh
   docker compose exec -T kadmin kadmin.local -r CUT.GR.JP add_principal -randkey HTTP/cut.gr.jp
   docker compose exec -T kadmin kadmin.local -r CUT.GR.JP ktadd -k /tmp/http.keytab HTTP/cut.gr.jp
   (umask 077; docker compose exec -T kadmin cat /tmp/http.keytab > http.keytab)
   docker compose exec -T kadmin rm /tmp/http.keytab
   ```

2. サイトのディレクトリの `.secrets/` に、`http.keytab` と、cut-auth の `certs/tls/ca.crt` (`ldap-ca.crt` に名前を変える) を置く。keytab があればサイトへのチケットを偽造できるので、コンテナのユーザーだけが読めるようにする。

   ```sh
   sudo chown 65532 .secrets/http.keytab && sudo chmod 400 .secrets/http.keytab
   ```

3. `.env` に `KRB5_KTNAME` と `LDAP_*` を設定する (`.env.sample` を参照)。`LDAP_PASSWORD` は cut-auth の `.env` の `LDAP_WEBSITE_PASSWORD`。`GOOGLE_CLIENT_ID` と `GOOGLE_CLIENT_SECRET` は使わない。

principal は `NEXTAUTH_URL` のホスト名から決まる。`ktadd` を実行するたびに鍵が変わり、前の keytab は使えなくなる。

### 切り替える前の確認

管理者が次の両方を済ませていないと、管理画面に入れなくなる。

- Kerberos の鍵がある (cut-auth の `member show <会員 ID>` で確かめ、なければ `member enable <会員 ID>`)
- ブラウザを設定している

## ブラウザの設定

`kinit <会員 ID>` でチケットを取得し、チケットを送る相手としてサイトをブラウザに登録する。

- Firefox: `about:config` の `network.negotiate-auth.trusted-uris` に `cut.gr.jp` を書く。
- Chrome: ポリシー `AuthServerAllowlist` に `cut.gr.jp` を書く。Linux では `/etc/opt/chrome/policies/managed/` の下の JSON (`{"AuthServerAllowlist": "cut.gr.jp,*.cut.gr.jp"}`)。`*.cut.gr.jp` だけでは `cut.gr.jp` に一致しない。

Linux の Chrome は、プロファイルで最初の 1 回だけチケットを送らないので、「再試行」を押す。シークレットモードでは、Chrome は既定でチケットを送らない。

## 開発環境

cut-auth を親ディレクトリに置き、Dev Container を起動した状態で、ホスト (Dev Container の外) で実行する。

```sh
.devcontainer/cut-auth.sh        # LDAP と KDC を起動し、開発用の会員と keytab を用意する
.devcontainer/cut-auth.sh down   # データごと削除する
```

表示された `LDAP_PASSWORD` を `.env` に書く。最初の管理者は DB に直接追加する (`cu_id` を `T999901` にすると、会員 ID 1 でログインできる)。

ホストのブラウザからログインするには、開発用の KDC のチケットを使う。Chrome の例:

```sh
export KRB5_CONFIG=$PWD/.devcontainer/.cut-auth/krb5.conf KRB5CCNAME=FILE:$PWD/.devcontainer/.cut-auth/ccache
kinit 1
google-chrome --user-data-dir="$(mktemp -d)" --auth-server-allowlist=localhost http://localhost:3000/admin/control
```

`AuthServerAllowlist` のポリシーがある PC では `--auth-server-allowlist` は無視されるので、ポリシーに `localhost` を加える。

## うまくいかないとき

| 表示 | 原因 |
| --- | --- |
| ログインには Kerberos のチケットが必要です。 | チケットがないか期限が切れている (`klist`)、またはブラウザの設定がない |
| Kerberos のチケットを確認できませんでした。 | keytab が古い、ホスト名が違う、時刻が 5 分以上ずれているなど。理由はサーバーのログに出る |
| このアカウントでは管理画面を利用できません。 | 一般管理者として登録されていない、ログインを拒否されている、または在籍していない |
| ログインできませんでした。時間をおいて再度お試しください。 | LDAP や DB に接続できない、または設定の誤り。理由はサーバーのログに出る |
