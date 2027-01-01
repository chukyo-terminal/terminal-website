// SPDX-FileCopyrightText: 2026-2027 KATO Hayate <dev@hayatek.jp>

/**
 * Discord Webhook APIのJSONパラメーターの型定義。
 *
 * @see https://docs.discord.com/developers/resources/webhook#execute-webhook
 */
export interface DiscordWebhookPayload {
  content?: string;
  username?: string;
  avatar_url?: string;
  embeds?: Array<{
    title?: string;
    description?: string;
    url?: string;
    timestamp?: string;
    color?: number;
    footer?: {
      text: string;
      icon_url?: string;
    };
    author?: {
      name: string;
      url?: string;
      icon_url?: string;
    };
    fields?: Array<{
      name: string;
      value: string;
      inline?: boolean;
    }>;
  }>;
  allowed_mentions?: {
    parse?: Array<'roles' | 'users' | 'everyone'>;
    users?: string[];
  };
}


/**
 * Discord の埋め込みのタイトルの最大文字数。
 */
export const DISCORD_TITLE_MAX_LENGTH = 256;


/**
 * Discord の埋め込みの説明の最大文字数。
 */
export const DISCORD_DESCRIPTION_MAX_LENGTH = 4096;


/**
 * Discord の応答を待つ時間（ms）。
 */
const REQUEST_TIMEOUT = 10_000;


/**
 * DiscordのWebhook URLに対して、指定したデータをPOSTする。
 *
 * @param webhookUrl - Discord WebhookのURL
 * @param payload - Discord Webhook APIにPOSTするデータ
 * @returns 関数 {@link fetch} の返す {@link Response} オブジェクト
 */
export async function postDiscordWebhook(webhookUrl: string, payload: DiscordWebhookPayload): Promise<Response> {
  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });

  if (!response.ok) {
    throw new Error(`Discord webhook request failed: ${response.status} ${response.statusText}`);
  }

  return response;
}
