// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useState } from 'react';

import { Pen, Trash2 } from 'lucide-react';

import FormModal, { DeleteModal } from '@/components/elements/form-modal';
import IconButton from '@/components/elements/icon-button';
import NewTabLink from '@/components/elements/new-tab-link';
import { toBioText } from '@/lib/markdown-it';
import { getAuthorPath } from '@/utils/author';
import { useSubmission } from '@/utils/use-submission';

import ProfileFields from './profile-fields';
import { ProfileFormSchema } from '../_lib/profile';

import type { JSX } from 'react';
import type { ActionResult } from '@/types';
import type { MemberProfile, ProfileFormValues } from '../_lib/profile';


/**
 * 会員のプロフィールの編集モーダル。
 *
 * @param properties - プロパティ
 * @returns モーダルの要素
 */
function ProfileFormModal({ member, onSubmit, onClose }: {
  member: MemberProfile;
  /** 送信処理。失敗した場合はエラーメッセージを返す */
  onSubmit: (values: ProfileFormValues) => Promise<string | null>;
  onClose: () => void;
}): JSX.Element {
  const { isSubmitting, error, setError, submit } = useSubmission();
  const [values, setValues] = useState<ProfileFormValues>({ displayName: member.displayName, bio: member.bio });

  const handleSubmit = async (): Promise<void> => {
    const parsed = ProfileFormSchema.safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? '入力内容が正しくありません。');
      return;
    }
    await submit(() => onSubmit(parsed.data), 'プロフィールの編集に失敗しました。');
  };

  return (
    <FormModal
      title={`${member.name}のプロフィール`}
      size="xl"
      submitLabel="保存"
      tone="save"
      isSubmitting={isSubmitting}
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <ProfileFields
        name={member.name}
        values={values}
        disabled={isSubmitting}
        onChange={(changed) => {
          setValues(changed);
          setError(null);
        }}
      />
    </FormModal>
  );
}


/**
 * ほかの会員のプロフィールの一覧（管理者向け）。編集と削除ができる。
 *
 * @param properties - プロパティ
 * @returns 一覧の要素
 */
export default function MemberProfileManager({ initialMembers, onUpdate }: {
  /** 表示名か自己紹介を設定している会員 */
  initialMembers: MemberProfile[];
  /** 会員のプロフィールを変更する（空の項目は削除する） */
  onUpdate: (userId: number, values: ProfileFormValues) => Promise<ActionResult>;
}): JSX.Element {
  const [members, setMembers] = useState(initialMembers);
  const [modal, setModal] = useState<{ type: 'edit' | 'delete'; member: MemberProfile } | null>(null);

  const closeModal = (): void => setModal(null);

  /**
   * 会員のプロフィールを変更し、一覧に反映する。
   *
   * @param userId - 会員のユーザーID
   * @param values - 変更後の値（空の項目は削除する）
   * @returns 失敗した場合はエラーメッセージ
   */
  async function update(userId: number, values: ProfileFormValues): Promise<string | null> {
    const result = await onUpdate(userId, values);
    if (!result.ok) {
      return result.error;
    }
    setMembers((previous) => previous
      .map((member) => (member.id === userId ? { ...member, ...values } : member))
      .filter(({ displayName, bio }) => displayName !== '' || bio !== ''));
    closeModal();
    return null;
  }

  return (
    <section className="flex flex-col gap-3">
      {modal?.type === 'edit' && (
        <ProfileFormModal
          member={modal.member}
          onSubmit={(values) => update(modal.member.id, values)}
          onClose={closeModal}
        />
      )}
      {modal?.type === 'delete' && (
        <DeleteModal
          title="プロフィールの削除"
          quote={[modal.member.displayName, modal.member.bio].filter(Boolean).join('\n\n')}
          onSubmit={() => update(modal.member.id, { displayName: '', bio: '' })}
          onClose={closeModal}
        >
          <p>{modal.member.name}の表示名と自己紹介を削除します。</p>
        </DeleteModal>
      )}

      <h2 className="text-lg font-medium">ほかの会員のプロフィール</h2>
      {members.length === 0 ? (
        <p className="text-sm text-gray-400">ありません。</p>
      ) : (
        <ul className="divide-y divide-gray-700 rounded-lg border border-gray-700">
          {members.map((member) => (
            <li key={member.id} className="flex items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="wrap-anywhere font-medium">
                    {member.displayName || member.name}
                    {member.displayName && (
                      <span className="text-sm font-normal text-gray-400">（{member.name}）</span>
                    )}
                  </span>
                  {member.isPublic && (
                    <NewTabLink href={getAuthorPath(member.id)} size="sm">公開ページを表示</NewTabLink>
                  )}
                </div>
                {member.bio && (
                  <p className="line-clamp-3 wrap-anywhere text-sm text-gray-400">{toBioText(member.bio)}</p>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                <IconButton
                  icon={Pen}
                  label={`${member.name}のプロフィールを編集`}
                  title="編集"
                  onClick={() => setModal({ type: 'edit', member })}
                />
                <IconButton
                  icon={Trash2}
                  label={`${member.name}のプロフィールを削除`}
                  title="削除"
                  isDanger
                  onClick={() => setModal({ type: 'delete', member })}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
