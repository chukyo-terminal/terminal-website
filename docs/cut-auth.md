# cut-auth への接続

管理画面のログインには、会員の認証基盤 [cut-auth](https://github.com/chukyo-terminal/cut-auth) を使う。対応しているのは Kerberos のチケット (SPNEGO) だけで、パスワードの入力欄や OpenID Connect・SAML でのログインはない。

## 仕組み

1. 未ログインで `/admin/control` 以下を開くと、`/admin/login` に転送する。
2. `/admin/login` は、ブラウザに `HTTP/<サイトのホスト名>` 宛てのチケットを要求し、keytab の鍵で検証する (KDC には接続しない)。
3. LDAP の `krbPrincipalName` で会員を探し、会員の情報を `users` テーブルに保存する。初めてログインした在籍中の会員は、ここで登録する。
4. 管理画面を利用できるユーザーなら、セッション (4 時間) を開始して、開こうとしたページに戻す。

利用できるのは、在籍状況が `active`・`inactive`・`restricted` の会員だけ。判定は `src/lib/account.ts` の `findAccount` で行い、ページの表示と操作のたびに確かめる。

ログアウトしても、チケットが残っている間は、管理画面を開き直すと再びログインする。

## 権限

管理画面でできることは、LDAP の `ou=organization` にある役職と所属で決まる。このサイトには保存しない。判定は `src/lib/organization.ts` と `src/lib/auth.ts` で行う。

| | 対象 | できること |
| --- | --- | --- |
| 管理者 | 役員、またはサイト運用部署の会員 | すべての管理機能 |
| 会員 | 上記以外の在籍中の会員 | 自分の記事の執筆・レビューの依頼・(承認された後の) 公開、画像のアップロード、自分の表示名・自己紹介・公開する肩書の編集、他の人の記事と画像の閲覧、レビューのコメント |

- 役員は、役員会 (`cn=board`) の配下の役職か、役員会の `member` に挙がった役職 (各局の局長) の在任者。CluVela の判定と同じ。
- サイト運用部署は、`.env` の `LDAP_SITE_DEPARTMENT` に、基点 (`dc=cut,dc=gr,dc=jp`) からの相対 DN で指定する。配下の部署を含め、所属会員 (`cn=members` の `member`) と役職の在任者が対象になる。指定しない場合は、役員だけが管理者になる。
- 公開済みの記事のスラッグ・非公開設定・タグは、保存するとすぐに公開ページに反映されるため、管理者だけが変更できる。
- 操作 (Server Action) のたびに LDAP を読んで確かめる。ページの表示では、読んだ結果を 60 秒間使い回す。
- LDAP を読めない間は、誰も管理者として扱わない (自分の記事の執筆は続けられる)。

## 記事のレビュー

記事を公開・公開予約するには、最新の版がすべての段階で承認されている必要がある。管理者の記事も同じ。経路の判定は `src/lib/review-routing.ts`、承認の確認は `src/utils/post-publish.ts` の `publishPostVersion` で行う。

| 記事 | 承認する順番 (各段階で 1 名) |
| --- | --- |
| 通常 | 担当課の課長 → 局長・執行委員 → サイト運用部署 |
| 組織運営 (執行委員だけが依頼できる。会長の記事は通常として扱う) | 会長・運営監査 → サイト運用部署 |

- 執筆者は、自分の記事を承認できない。課長が執筆者か空席なら、その代理 (`deputyOfRole`) が承認する。代理もいない課は選べない。
- 局長・執行委員の段階は、課長として承認した人以外が承認する。執筆者が局長・執行委員なら、その代理だけが承認する (代理がいなければ、ほかの局長・執行委員)。
- サイト運用部署に執筆者しかいなければ、上位の部署の長 (課長、局長の順。いなければその代理) が承認する。
- 差し戻しは、その段階で承認できる人のほか、会長・法務とその代理が、どの段階でも行える。承認済みでも、公開されるまでは差し戻せる。
- コメントは会員なら誰でも残せ、承認には影響しない。
- 依頼したときと、承認されて次の段階に進んだときに、`.env` の `DISCORD_REVIEW_WEBHOOK` に指定した Discord の Webhook に通知する (指定しない場合は通知しない)。その段階で承認できる人のうち、CluVela で Discord のアカウントを連携している人 (LDAP の `cutExternalAccount`) にはメンションする。通知に失敗しても、依頼と承認は成立する。
- 記事が初めて公開されたとき (公開予約を含む) に、`.env` の `DISCORD_POST_WEBHOOK` に指定した Discord の Webhook に通知する (指定しない場合は通知しない)。更新の公開と、非公開に設定した記事は通知しない。通知に失敗しても、公開は成立する。同じときに Twitter にも投稿する ([docs/twitter.md](twitter.md))。
- 依頼した後にタイトル・説明・本文を変えると、承認は無効になり、公開予約も取り消される。公開前のスラッグ・非公開設定・タグも同じだが、管理者が変えた場合は無効にしない。

## 肩書

著者のプロフィールページには、LDAP の `ou=organization` で会員が就いている役職を肩書として表示する。どれを公開するかは、会員が管理画面の「プロフィール」で選ぶ。

- 一度も選んでいない会員は、副課長以上の役職 (役員会の配下の役職と、局・課の長とその代理) だけを公開する。班の役職などは、選んだ場合だけ公開する。一度選ぶと、後から就いた役職は自動では公開しない。
- `users.public_role_dns` に保存するのは選択だけで、役職名と在任者は表示のたびに LDAP から読む (結果は 60 秒間使い回す)。役職を外れると表示されなくなる。
- 表示名は「部署名 役職名」。委員会と役員会の直下の役職は役職名だけにする (CluVela と同じ)。
- LDAP を読めない間は、肩書を表示しない。

## 会員の情報の同期

`users` の会員 ID (`member_id`)・CU_ID・氏名・メールアドレス・在籍状況・連携したアカウントは LDAP の写しで、ログイン時と `LDAP_SYNC_INTERVAL` 秒ごと (既定 300) に上書きする。`display_name` (公開ページに表示する名前) と `bio` (著者のプロフィールページに表示する自己紹介) だけは LDAP になく、会員が管理画面の「プロフィール」で自分のものを編集する (レビューは通さず、保存するとすぐに公開ページに反映される。管理者は、同じ画面でほかの会員のものも編集・削除できる)。`display_name` が空の場合は、氏名を表示する。

- ほかのテーブルは、これまでどおり `users.id` を参照する。
- 会員 ID のないユーザー (移行前のユーザー) は、CU_ID で会員を探して対応付ける。対応付けた後は会員 ID だけで照合する。
- 定期的な同期ではユーザーを追加しない。管理画面を利用しない会員の情報は、このサイトには保存しない。
- CU_ID は、LDAP に学籍番号がない会員や、ほかのユーザーと重複する会員では空になる。
- LDAP から会員がいなくなっても、投稿などを残すためユーザーは削除しない (ログインはできなくなる)。
- 連携したアカウント (`twitter_username`・`github_username`) は、会員が CluVela で連携した Twitter と GitHub のユーザー名で、LDAP の `cutExternalAccount` から取り出す。記事を公開している会員のものだけを著者のプロフィールページ (`/authors/<users.id>`) に表示し、Twitter のユーザー名は記事の公開を告知する文章のメンションにも使う。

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

権限の判定とレビューのために、`LDAP_USERNAME` のアカウントには `ou=organization` 以下 (部署・役職・グループ) を読み取る権限が必要になる (cut-auth の `uid=website` にはある)。読み取れないと、誰も管理者として扱われず、レビューも依頼・承認できない。

連携したアカウントの表示と、レビューの依頼の通知でのメンションには、cut-auth の LDAP に CluVela の `res/ldifs/10-mod-external_account.ldif` のスキーマと、`LDAP_USERNAME` のアカウントが会員の `cutExternalAccount` を読み取る権限が必要になる。読み取れない場合は、連携していないものとして扱う。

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

表示された `LDAP_PASSWORD` を `.env` に書く。どの会員も、最初のログインで `users` に登録される。会員ごとの役職と所属は、スクリプトの出力に表示される。

### サンプルデータ

`pnpm drz:push` でテーブルを作った後、Dev Container の中で実行する。

```sh
pnpm drz:seed
```

記事 (公開・下書き・公開予約・非公開・レビューの各段階)、限定共有リンク、評価とコメント、画像、活動実績、Q&A、お問い合わせを投入する。実行するたびにサンプルデータだけを作り直すので、レビューを承認して状態が進んでも元に戻せる (対象は `.devcontainer/seed.sql` の先頭を参照)。

レビューを試すには、`.env` の `LDAP_SITE_DEPARTMENT` が必要 (`.env.devcontainer.sample` を参照)。`kinit <会員 ID>` で会員を切り替える。

| 記事 (スラッグ) | 承認できる会員 ID |
| --- | --- |
| `sample-review-division`・`sample-update-review` | 2 |
| `sample-review-deputy` | 7 |
| `sample-review-executive` | 1・4・5・6・10 |
| `sample-review-site` | 8 |
| `sample-review-site-fallback` | 10 |
| `sample-review-governance` | 1・9 |
| `sample-review-governance-site` | 8 |

ほかに、承認済み (`sample-approved`)・公開予約 (`sample-scheduled`)・差し戻し (`sample-rejected`)・取り下げ (`sample-withdrawn`)・変更により無効 (`sample-invalidated`) の記事がある。執筆者はおもに会員 3。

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
| このアカウントでは管理画面を利用できません。 | 在籍していない |
| ログインできませんでした。時間をおいて再度お試しください。 | LDAP や DB に接続できない、または設定の誤り。理由はサーバーのログに出る |
