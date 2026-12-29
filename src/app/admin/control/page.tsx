import { ORGANIZATION_ERROR, isAdministrator, requirePermission } from '@/lib/auth';

import type { JSX } from 'react';

/**
 * サイト管理ページを生成する。
 *
 * @returns 生成されたサイト管理ページの要素
 */
export default async function ControlPage(): Promise<JSX.Element> {
  const account = await requirePermission('member');
  // 管理者向けのページは、組織の情報を読み込めないとこのページに転送されるため、理由を表示する
  const isOrganizationAvailable = await isAdministrator(account).then(() => true).catch(() => false);
  return (
    <div className="mx-auto px-4 py-8">
      <h1 className="md:mt-8 text-2xl font-bold mb-4">サイト管理</h1>
      {!isOrganizationAvailable && <p role="alert" className="text-red-300">{ORGANIZATION_ERROR}</p>}
    </div>
  );
}
