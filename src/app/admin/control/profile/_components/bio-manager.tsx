// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useState } from 'react';

import { Pen, Trash2 } from 'lucide-react';

import FormModal, { DeleteModal } from '@/components/elements/form-modal';
import IconButton from '@/components/elements/icon-button';
import NewTabLink from '@/components/elements/new-tab-link';
import { getAuthorPath } from '@/utils/author';
import { useSubmission } from '@/utils/use-submission';

import BioField from './bio-field';
import { ProfileFormSchema } from '../_lib/profile';

import type { JSX } from 'react';
import type { ActionResult } from '@/types';
import type { MemberBio, ProfileFormValues } from '../_lib/profile';


/**
 * 自己紹介の編集モーダル。
 *
 * @param properties - プロパティ
 * @returns モーダルの要素
 */
function BioFormModal({ member, onSubmit, onDelete, onClose }: {
  member: MemberBio;
  /** 送信処理。失敗した場合はエラーメッセージを返す */
  onSubmit: (values: ProfileFormValues) => Promise<string | null>;
  /** 削除処理を始める */
  onDelete: () => void;
  onClose: () => void;
}): JSX.Element {
  const { isSubmitting, error, setError, submit } = useSubmission();
  const [bio, setBio] = useState(member.bio);

  const handleSubmit = async (): Promise<void> => {
    const parsed = ProfileFormSchema.safeParse({ bio });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? '入力内容が正しくありません。');
      return;
    }
    await submit(() => onSubmit(parsed.data), '自己紹介の編集に失敗しました。');
  };

  return (
    <FormModal
      title={`${member.name}の自己紹介`}
      size="lg"
      submitLabel="保存"
      tone="save"
      isSubmitting={isSubmitting}
      error={error}
      onSubmit={handleSubmit}
      onDelete={onDelete}
      onClose={onClose}
    >
      <BioField
        value={bio}
        disabled={isSubmitting}
        autoFocus
        onChange={(value) => {
          setBio(value);
          setError(null);
        }}
      />
    </FormModal>
  );
}


/**
 * ほかの会員の自己紹介の一覧（管理者向け）。編集と削除ができる。
 *
 * @param properties - プロパティ
 * @returns 一覧の要素
 */
export default function BioManager({ initialMembers, onUpdate }: {
  /** 自己紹介を設定している会員 */
  initialMembers: MemberBio[];
  /** 会員の自己紹介を変更する（空の場合は削除する） */
  onUpdate: (userId: number, values: ProfileFormValues) => Promise<ActionResult>;
}): JSX.Element {
  const [members, setMembers] = useState(initialMembers);
  const [modal, setModal] = useState<{ type: 'edit' | 'delete'; member: MemberBio } | null>(null);

  const closeModal = (): void => setModal(null);

  /**
   * 会員の自己紹介を変更し、一覧に反映する。
   *
   * @param userId - 会員のユーザーID
   * @param bio - 変更後の自己紹介（空の場合は削除する）
   * @returns 失敗した場合はエラーメッセージ
   */
  async function update(userId: number, bio: string): Promise<string | null> {
    const result = await onUpdate(userId, { bio });
    if (!result.ok) {
      return result.error;
    }
    setMembers((previous) => (
      bio === ''
        ? previous.filter(({ id }) => id !== userId)
        : previous.map((member) => (member.id === userId ? { ...member, bio } : member))
    ));
    closeModal();
    return null;
  }

  return (
    <section className="flex flex-col gap-3">
      {modal?.type === 'edit' && (
        <BioFormModal
          member={modal.member}
          onSubmit={({ bio }) => update(modal.member.id, bio)}
          onDelete={() => setModal({ type: 'delete', member: modal.member })}
          onClose={closeModal}
        />
      )}
      {modal?.type === 'delete' && (
        <DeleteModal
          title="自己紹介の削除"
          quote={modal.member.bio}
          onSubmit={() => update(modal.member.id, '')}
          onClose={closeModal}
        >
          <p>{modal.member.name}の自己紹介を削除します。</p>
        </DeleteModal>
      )}

      <h2 className="text-lg font-medium">ほかの会員の自己紹介</h2>
      {members.length === 0 ? (
        <p className="text-sm text-gray-400">ありません。</p>
      ) : (
        <ul className="divide-y divide-gray-700 rounded-lg border border-gray-700">
          {members.map((member) => (
            <li key={member.id} className="flex items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-medium">{member.name}</span>
                  {member.isPublic && (
                    <NewTabLink href={getAuthorPath(member.id)} size="sm">公開ページを表示</NewTabLink>
                  )}
                </div>
                <p className="line-clamp-3 whitespace-pre-wrap wrap-anywhere text-sm text-gray-400">{member.bio}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <IconButton
                  icon={Pen}
                  label={`${member.name}の自己紹介を編集`}
                  title="編集"
                  onClick={() => setModal({ type: 'edit', member })}
                />
                <IconButton
                  icon={Trash2}
                  label={`${member.name}の自己紹介を削除`}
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
