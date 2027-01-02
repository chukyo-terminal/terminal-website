// SPDX-FileCopyrightText: 2027 KATO Hayate <dev@hayatek.jp>

import { cookies } from 'next/headers';

import TwitterConnectionManager from './_components/twitter-connection-manager';
import {
  AUTHORIZATION_COOKIE_NAME, getAuthorizationCookieOptions, getTwitterRedirectUri,
} from './_lib/authorization';
import { checkPermission, requirePermission } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { createTwitterAuthorization, getTwitterConfig } from '@/utils/twitter';
import { deleteTwitterConnection, getTwitterConnection } from '@/utils/twitter-connection';

import type { JSX } from 'react';
import type { ActionResult } from '@/types';
import type { PendingAuthorization } from './_lib/authorization';

export const dynamic = 'force-dynamic';


export default async function TwitterControlPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<JSX.Element> {
  await requirePermission('admin');
  const { result } = await searchParams;

  async function startConnection(): Promise<ActionResult<string>> {
    'use server';
    const permissionError = await checkPermission('admin');
    if (permissionError) {
      return { ok: false, error: permissionError };
    }
    const config = getTwitterConfig();
    const redirectUri = getTwitterRedirectUri();
    if (!config || !redirectUri) {
      return { ok: false, error: 'Twitter API の設定がありません。' };
    }
    const { url, state, codeVerifier } = createTwitterAuthorization(config, redirectUri);
    const pending: PendingAuthorization = { state, codeVerifier };
    const cookieStore = await cookies();
    cookieStore.set(AUTHORIZATION_COOKIE_NAME, JSON.stringify(pending), getAuthorizationCookieOptions());
    return { ok: true, data: url };
  }

  async function disconnect(): Promise<ActionResult> {
    'use server';
    const permissionError = await checkPermission('admin');
    if (permissionError) {
      return { ok: false, error: permissionError };
    }
    try {
      await deleteTwitterConnection();
      return { ok: true };
    } catch (e) {
      logger.error({ err: e }, 'Failed to disconnect the Twitter account');
      return { ok: false, error: '連携を解除できませんでした。' };
    }
  }

  return (
    <div className="mx-auto px-4 py-12">
      <TwitterConnectionManager
        connection={await getTwitterConnection()}
        isConfigured={getTwitterConfig() !== null}
        result={typeof result === 'string' ? result : null}
        onConnect={startConnection}
        onDisconnect={disconnect}
      />
    </div>
  );
}
