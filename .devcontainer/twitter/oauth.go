// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

package playground

import (
	"net/http"
	"net/url"
	"strings"
)

// モックサーバーが発行するアクセストークンの接頭辞。
const userAccessTokenPrefix = "playground_access_token_"

// Authorization ヘッダーのトークンが、アカウントの連携で発行したものかどうかを判定する。
func isUserAccessToken(authHeader string) bool {
	_, token, _ := strings.Cut(authHeader, " ")
	return strings.HasPrefix(strings.TrimSpace(token), userAccessTokenPrefix)
}

// アカウントの連携に必要な、認可画面とトークンの無効化の API を登録する。
func registerOAuthHandlers(mux *http.ServeMux) {
	// go.mod の Go のバージョンが古く、パターンにメソッドを指定できない
	mux.HandleFunc("/i/oauth2/authorize", handleAuthorize)
	mux.HandleFunc("/2/oauth2/revoke", handleRevoke)
}

// 認可画面の代わりに、確認せずに認可して、元のサイトに戻す。
func handleAuthorize(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	redirectURI, err := url.Parse(query.Get("redirect_uri"))
	if err != nil || redirectURI.Host == "" || query.Get("response_type") != "code" || query.Get("code_challenge") == "" {
		http.Error(w, "Invalid authorization request", http.StatusBadRequest)
		return
	}
	parameters := redirectURI.Query()
	parameters.Set("code", "playground_code")
	parameters.Set("state", query.Get("state"))
	redirectURI.RawQuery = parameters.Encode()
	http.Redirect(w, r, redirectURI.String(), http.StatusFound)
}

// トークンは保存していないため、何もせずに成功を返す。
func handleRevoke(w http.ResponseWriter, _ *http.Request) {
	WriteJSONSafe(w, http.StatusOK, map[string]any{"revoked": true})
}
