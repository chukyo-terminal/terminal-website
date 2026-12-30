// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

/**
 * 検証したチケット。
 */
export type VerifiedTicket = {
  /** レルムを含む principal（例: `14@CUT.GR.JP`） */
  principal: string;
  /** ブラウザに返すトークン（Base64。ない場合は `null`） */
  response: string | null;
};


/**
 * チケットが有効でないことを表すエラー（期限切れ・再使用・別のサービス宛て・Kerberos でないなど）。
 */
export class InvalidTicketError extends Error {
  override name = 'InvalidTicketError';
}


/**
 * ブラウザが送った SPNEGO のトークンに含まれる、このサイト（`HTTP/<サイトのホスト名>`）宛てのチケットを検証する。
 *
 * keytab の鍵だけで検証し、KDC には接続しない。同じトークンの再使用は Kerberos のライブラリが拒否する。
 * 次の環境変数を使用する（`KRB5_` で始まるものは、Kerberos のライブラリが読み取る）。
 *
 * - `NEXTAUTH_URL`: サイトの URL（`NEXT_PUBLIC_APP_URL` は、ビルドしたときの値に固定されるため使用しない）
 * - `KRB5_KTNAME`: keytab のパス
 * - `KRB5_CONFIG`: krb5.conf のパス（省略した場合は `/etc/krb5.conf`）
 *
 * @param token - SPNEGO のトークン（Base64）
 * @returns 検証したチケット
 * @throws `InvalidTicketError` チケットが有効でない場合。それ以外のエラーは、設定の誤りなどで検証できない場合
 */
export async function verifyTicket(token: string): Promise<VerifiedTicket> {
  const siteUrl = URL.parse(process.env.NEXTAUTH_URL ?? '');
  if (!siteUrl) {
    throw new Error('NEXTAUTH_URL is not configured.');
  }
  // ネイティブモジュールのため、ログインするときまで読み込まない
  const { default: kerberos } = await import('kerberos');
  const server = await kerberos.initializeServer(`HTTP@${siteUrl.hostname}`);
  let response: unknown;
  try {
    response = await server.step(token);
  } catch (e) {
    throw new InvalidTicketError(e instanceof Error ? e.message : String(e), { cause: e });
  }
  // Kerberos では1往復で終わる。続きが必要な方式には対応しない
  if (!server.contextComplete || !server.username) {
    throw new InvalidTicketError('The security context is not established.');
  }
  return { principal: server.username, response: typeof response === 'string' && response ? response : null };
}
