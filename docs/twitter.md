# Twitter への自動投稿

記事が初めて公開されたとき (公開予約を含む) に、管理画面で連携したアカウントで、記事の URL を含む告知を投稿する。更新の公開と、非公開に設定した記事は投稿しない。

投稿に失敗しても、公開は成立する。二重に投稿しないよう、自動では再試行しない。理由はログに記録する。

## 準備

1. 投稿に使うアカウントで [Twitter の Developer Console](https://developer.x.com/en/portal/dashboard) にログインし、アプリを作成する。
2. アプリの認証の設定で OAuth 2.0 を有効にする。種類は Web App、権限は読み取りと書き込みにし、Callback URI に `<サイトの URL>/admin/control/twitter/callback` を登録する。
3. OAuth 2.0 の Client ID と Client Secret を、`.env` の `TWITTER_CLIENT_ID` と `TWITTER_CLIENT_SECRET` に設定する。
4. クレジットを購入する。URL を含む投稿は 1 件 $0.200 (2027 年 1 月時点。[料金](https://docs.x.com/x-api/getting-started/pricing))。残高がないと投稿できない。
5. 投稿に使うアカウントで Twitter にログインしたブラウザで、管理画面の「投稿管理」→「Twitter連携」を開き、連携する。表示されたユーザー名が正しいことを確かめる。

OAuth 1.0a は 2027 年 3 月 31 日に廃止される予定のため、使用しない。

## トークン

アクセストークンは 2 時間で期限が切れるため、投稿するときに更新する。更新用のトークンは更新のたびに変わるので、環境変数ではなく `twitter_connection` テーブルに保存する。

Twitter の設定画面でアプリの連携を取り消した場合などで更新できなくなると、連携は自動で解除される。もう一度連携すること。

## 開発環境

Dev Container では、Twitter の代わりにモックサーバー (`.devcontainer/twitter`) に投稿する。`.env.devcontainer.sample` の設定のまま「Twitter連携」で連携すると、認可画面を表示せずに `@playground_user` と連携する。投稿した内容は <http://localhost:8080/playground> で確認できる。
