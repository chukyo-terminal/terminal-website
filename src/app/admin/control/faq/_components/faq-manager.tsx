// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import Link from 'next/link';
import { useId, useState } from 'react';

import {
  ArrowDown, ArrowUp, ExternalLink, FolderPlus, MessageCircleQuestionMark, Pen, Plus, Trash2,
} from 'lucide-react';

import Alert from '@/components/elements/alert';
import { EmptyState } from '@/components/elements/empty-state';
import FormModal, { DeleteModal } from '@/components/elements/form-modal';
import IconButton from '@/components/elements/icon-button';
import NewTabLink from '@/components/elements/new-tab-link';
import { faqMarkdownIt } from '@/lib/markdown-it';
import {
  ICON_BUTTON_CLASS_NAME, INPUT_CLASS_NAME, PRIMARY_BUTTON_CLASS_NAME, SECONDARY_BUTTON_CLASS_NAME,
} from '@/styles/class-names';
import '@/styles/markdown.css';
import { formatDateTime } from '@/utils/date';
import { useSubmission } from '@/utils/use-submission';
import { useTemporaryState } from '@/utils/use-temporary-state';

import { PrivateBadge } from '../../posts/_components/post-status-badge';
import {
  FAQ_ANSWER_MAX_LENGTH, FAQ_CATEGORY_TITLE_MAX_LENGTH, FAQ_QUESTION_MAX_LENGTH, FaqCategoryFormSchema, FaqFormSchema,
  moveItem, toAnswerExcerpt,
} from '../_lib/faq';

import type { JSX } from 'react';
import type { ActionResult } from '@/types';
import type {
  FaqCategoryFormValues, FaqFormValues, FaqMutationResult, ManagedFaq, ManagedFaqCategory,
} from '../_lib/faq';


/**
 * 操作結果の通知を表示する時間（ms）。
 */
const NOTICE_DURATION = 5000;


/**
 * 表示中のモーダルと、その操作対象。
 */
type ModalState =
  | { type: 'create-category' }
  | { type: 'edit-category'; categoryId: number }
  | { type: 'delete-category'; categoryId: number }
  | { type: 'create-faq'; categoryId: number }
  | { type: 'edit-faq'; faqId: number }
  | { type: 'delete-faq'; faqId: number };


/**
 * 操作結果の通知。
 */
type Notice = {
  type: 'success' | 'error';
  message: string;
  /** 強調表示する行（`category-{ID}` または `faq-{ID}`） */
  highlight?: string;
};


/**
 * Q&Aのフォームで編集中の入力値。
 */
type FaqFormState = {
  categoryId: number;
  question: string;
  answer: string;
  isPrivate: boolean;
};


/**
 * Q&Aをフォームの初期値に変換する。
 *
 * @param faq - Q&A
 * @returns フォームの初期値
 */
function toFaqFormState(faq: ManagedFaq): FaqFormState {
  return { categoryId: faq.categoryId, question: faq.question, answer: faq.answer, isPrivate: faq.isPrivate };
}


/**
 * 分類の追加・編集モーダル。
 *
 * @param properties - プロパティ
 * @returns モーダルの要素
 */
function CategoryFormModal({
  initialTitle,
  onSubmit,
  onDelete,
  onClose,
}: {
  initialTitle: string;
  /** 送信処理。失敗した場合はエラーメッセージを返す */
  onSubmit: (values: FaqCategoryFormValues) => Promise<string | null>;
  /** 削除処理を始める（編集時のみ） */
  onDelete?: () => void;
  onClose: () => void;
}): JSX.Element {
  const { isSubmitting, error, setError, submit } = useSubmission();
  const [categoryTitle, setCategoryTitle] = useState(initialTitle);

  const handleSubmit = async (): Promise<void> => {
    const values: FaqCategoryFormValues = { title: categoryTitle };
    const parsed = FaqCategoryFormSchema.safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? '入力内容が正しくありません。');
      return;
    }
    await submit(() => onSubmit(values), `分類の${onDelete ? '編集' : '追加'}に失敗しました。`);
  };

  return (
    <FormModal
      title={onDelete ? '分類の編集' : '分類の追加'}
      submitLabel={onDelete ? '保存' : '追加'}
      tone={onDelete ? 'save' : 'create'}
      isSubmitting={isSubmitting}
      error={error}
      onSubmit={handleSubmit}
      onDelete={onDelete}
      onClose={onClose}
    >
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">分類名</span>
        <input
          type="text"
          name="title"
          value={categoryTitle}
          maxLength={FAQ_CATEGORY_TITLE_MAX_LENGTH}
          placeholder="例: 入会について"
          autoFocus
          required
          disabled={isSubmitting}
          onChange={(event) => {
            setCategoryTitle(event.target.value);
            setError(null);
          }}
          className={INPUT_CLASS_NAME}
        />
        <span className="text-xs text-gray-400">公開ページでは、分類ごとに見出しを付けてQ&Aを表示します。</span>
      </label>
    </FormModal>
  );
}


/**
 * Q&Aの追加・編集モーダル。回答は Markdown で入力し、公開ページでの見た目を確認できる。
 *
 * @param properties - プロパティ
 * @returns モーダルの要素
 */
function FaqFormModal({
  categories,
  initialValues,
  onSubmit,
  onDelete,
  onClose,
}: {
  categories: readonly ManagedFaqCategory[];
  initialValues: FaqFormState;
  /** 送信処理。失敗した場合はエラーメッセージを返す */
  onSubmit: (values: FaqFormValues) => Promise<string | null>;
  /** 削除処理を始める（編集時のみ） */
  onDelete?: () => void;
  onClose: () => void;
}): JSX.Element {
  const tabsId = useId();
  const { isSubmitting, error, setError, submit } = useSubmission();
  const [values, setValues] = useState<FaqFormState>(initialValues);
  const [answerTab, setAnswerTab] = useState<'edit' | 'preview'>('edit');

  /**
   * 入力値を変更する。
   *
   * @param changes - 変更する値
   */
  function update(changes: Partial<FaqFormState>): void {
    setValues((previous) => ({ ...previous, ...changes }));
    setError(null);
  }

  const handleSubmit = async (): Promise<void> => {
    const formValues: FaqFormValues = values;
    const parsed = FaqFormSchema.safeParse(formValues);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? '入力内容が正しくありません。');
      return;
    }
    await submit(() => onSubmit(formValues), `Q&Aの${onDelete ? '編集' : '追加'}に失敗しました。`);
  };

  return (
    <FormModal
      title={onDelete ? 'Q&Aの編集' : 'Q&Aの追加'}
      size="lg"
      submitLabel={onDelete ? '保存' : '追加'}
      tone={onDelete ? 'save' : 'create'}
      isSubmitting={isSubmitting}
      error={error}
      onSubmit={handleSubmit}
      onDelete={onDelete}
      onClose={onClose}
    >
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">分類</span>
        <select
          name="categoryId"
          value={values.categoryId}
          disabled={isSubmitting}
          onChange={(event) => update({ categoryId: Number(event.target.value) })}
          className={INPUT_CLASS_NAME}
        >
          {categories.map((category) => (
            <option key={category.id} value={category.id}>{category.title}</option>
          ))}
        </select>
        {onDelete && values.categoryId !== initialValues.categoryId && (
          <span className="text-xs text-gray-400">保存すると、変更先の分類の末尾に移動します。</span>
        )}
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">質問</span>
        <input
          type="text"
          name="question"
          value={values.question}
          maxLength={FAQ_QUESTION_MAX_LENGTH}
          placeholder="例: プログラミングの経験がなくても入会できますか？"
          autoFocus
          required
          disabled={isSubmitting}
          onChange={(event) => update({ question: event.target.value })}
          className={INPUT_CLASS_NAME}
        />
      </label>
      <div className="flex flex-col gap-1">
        <div className="flex items-end justify-between gap-2">
          <span id={`${tabsId}-label`} className="text-sm font-medium">回答</span>
          <div role="tablist" aria-labelledby={`${tabsId}-label`} className="flex gap-1 text-sm">
            {([['edit', '編集'], ['preview', 'プレビュー']] as const).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                role="tab"
                id={`${tabsId}-${tab}-tab`}
                aria-selected={answerTab === tab}
                aria-controls={`${tabsId}-${tab}`}
                onClick={() => setAnswerTab(tab)}
                className={
                  'rounded px-3 py-1 transition-colors '
                  + (answerTab === tab
                    ? 'bg-gray-700 text-white'
                    : 'text-gray-400 hover:bg-gray-700/60 hover:text-gray-200')
                }
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {answerTab === 'edit' ? (
          <div id={`${tabsId}-edit`} role="tabpanel" aria-labelledby={`${tabsId}-edit-tab`}>
            <textarea
              name="answer"
              aria-labelledby={`${tabsId}-label`}
              value={values.answer}
              rows={10}
              maxLength={FAQ_ANSWER_MAX_LENGTH}
              placeholder="回答を入力"
              required
              disabled={isSubmitting}
              onChange={(event) => update({ answer: event.target.value })}
              className={`${INPUT_CLASS_NAME} resize-y text-sm leading-relaxed`}
            />
          </div>
        ) : (
          <div
            id={`${tabsId}-preview`}
            role="tabpanel"
            aria-labelledby={`${tabsId}-preview-tab`}
            className="min-h-56 rounded border border-gray-600 bg-gray-900 px-3 py-2"
          >
            {values.answer.trim() === '' ? (
              <p className="text-sm text-gray-500">回答が入力されていません</p>
            ) : (
              <div
                className="markdown-body text-sm text-gray-300"
                // HTML を使用できない設定で変換するため、無害化は不要
                dangerouslySetInnerHTML={{ __html: faqMarkdownIt.render(values.answer) }}
              />
            )}
          </div>
        )}
        <span className="flex flex-wrap justify-between gap-x-4 text-xs text-gray-400">
          <span>
            Markdown形式で入力できます。リンクは <code className="text-gray-300">[会則](/bylaws)</code> のように書きます。
            HTMLは使用できません。
          </span>
          <span className="tabular-nums">{values.answer.length} / {FAQ_ANSWER_MAX_LENGTH}</span>
        </span>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          name="isPrivate"
          checked={values.isPrivate}
          disabled={isSubmitting}
          onChange={(event) => update({ isPrivate: event.target.checked })}
          className="mt-0.5 h-4 w-4 accent-emerald-500"
        />
        <span>
          非公開にする
          <span className="block text-xs text-gray-400">公開ページには表示されません。下書きとして保存する場合などに使います。</span>
        </span>
      </label>
    </FormModal>
  );
}


/**
 * 並べ替えボタン（上へ・下へ）。
 *
 * @param properties - プロパティ
 * @returns ボタンの要素
 */
function MoveButtons({
  label,
  index,
  count,
  onMove,
}: {
  /** 操作対象の名前（読み上げ用） */
  label: string;
  index: number;
  count: number;
  onMove: (offset: -1 | 1) => void;
}): JSX.Element {
  return (
    <>
      <IconButton
        icon={ArrowUp}
        label={`${label}を上に移動`}
        title="上に移動"
        disabled={index === 0}
        onClick={() => onMove(-1)}
      />
      <IconButton
        icon={ArrowDown}
        label={`${label}を下に移動`}
        title="下に移動"
        disabled={index === count - 1}
        onClick={() => onMove(1)}
      />
    </>
  );
}


type FaqManagerProperties = {
  initialCategories: ManagedFaqCategory[];
  onCreateCategory: (values: FaqCategoryFormValues) => Promise<ActionResult<FaqMutationResult>>;
  onUpdateCategory: (id: number, values: FaqCategoryFormValues) => Promise<ActionResult<FaqMutationResult>>;
  onDeleteCategory: (id: number) => Promise<ActionResult<ManagedFaqCategory[]>>;
  onReorderCategories: (orderedIds: number[]) => Promise<ActionResult<ManagedFaqCategory[]>>;
  onCreateFaq: (values: FaqFormValues) => Promise<ActionResult<FaqMutationResult>>;
  onUpdateFaq: (id: number, values: FaqFormValues) => Promise<ActionResult<FaqMutationResult>>;
  onDeleteFaq: (id: number) => Promise<ActionResult<ManagedFaqCategory[]>>;
  onReorderFaqs: (categoryId: number, orderedIds: number[]) => Promise<ActionResult<ManagedFaqCategory[]>>;
};


/**
 * Q&A管理画面を生成する。分類ごとにQ&Aを表示し、追加・編集・削除・並べ替えができる。
 *
 * @param properties - 初期表示する分類と、分類・Q&Aを操作するServer Action
 * @returns 生成した画面
 */
export default function FaqManager({
  initialCategories,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onReorderCategories,
  onCreateFaq,
  onUpdateFaq,
  onDeleteFaq,
  onReorderFaqs,
}: FaqManagerProperties): JSX.Element {
  const [categories, setCategories] = useState<ManagedFaqCategory[]>(initialCategories);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [notice, setNotice] = useTemporaryState<Notice>(NOTICE_DURATION);
  const [isReordering, setIsReordering] = useState(false);

  const allFaqs = categories.flatMap((category) => category.faqs);
  const privateCount = allFaqs.filter((faq) => faq.isPrivate).length;
  const modalCategory = modal && (modal.type === 'edit-category' || modal.type === 'delete-category')
    ? categories.find((category) => category.id === modal.categoryId)
    : undefined;
  const modalFaq = modal && (modal.type === 'edit-faq' || modal.type === 'delete-faq')
    ? allFaqs.find((faq) => faq.id === modal.faqId)
    : undefined;

  const closeModal = (): void => setModal(null);

  /**
   * 並べ替えを行う。結果を待たずに一覧に反映し、失敗した場合は元に戻す。
   *
   * @param reordered - 並べ替え後の分類
   * @param action - 並べ替えを保存する処理
   * @param fallback - 想定外のエラーの場合のメッセージ
   */
  async function reorder(
    reordered: ManagedFaqCategory[],
    action: () => Promise<ActionResult<ManagedFaqCategory[]>>,
    fallback: string,
  ): Promise<void> {
    // 保存中に続けて並べ替えると、保存の順序が前後するおそれがあるため受け付けない
    if (isReordering) {
      return;
    }
    const previous = categories;
    setCategories(reordered);
    setIsReordering(true);
    try {
      const result = await action();
      if (result.ok) {
        setCategories(result.data);
      } else {
        setCategories(previous);
        setNotice({ type: 'error', message: result.error });
      }
    } catch (e) {
      console.error(fallback, e);
      setCategories(previous);
      setNotice({ type: 'error', message: fallback });
    } finally {
      setIsReordering(false);
    }
  }

  /**
   * 分類を1つ移動する。
   *
   * @param index - 移動する分類の位置
   * @param offset - 移動する方向
   */
  function moveCategory(index: number, offset: -1 | 1): void {
    const moved = moveItem(categories, index, offset);
    if (moved) {
      void reorder(moved, () => onReorderCategories(moved.map((category) => category.id)), '分類の並べ替えに失敗しました。');
    }
  }

  /**
   * 分類内でQ&Aを1つ移動する。
   *
   * @param category - Q&Aの分類
   * @param index - 移動するQ&Aの位置
   * @param offset - 移動する方向
   */
  function moveFaq(category: ManagedFaqCategory, index: number, offset: -1 | 1): void {
    const moved = moveItem(category.faqs, index, offset);
    if (moved) {
      void reorder(
        categories.map((current) => (current.id === category.id ? { ...current, faqs: moved } : current)),
        () => onReorderFaqs(category.id, moved.map((faq) => faq.id)),
        'Q&Aの並べ替えに失敗しました。',
      );
    }
  }

  return (
    <div className="mx-auto flex flex-col gap-6 px-4 py-12">
      {modal?.type === 'create-category' && (
        <CategoryFormModal
          initialTitle=""
          onSubmit={async (values) => {
            const result = await onCreateCategory(values);
            if (!result.ok) {
              return result.error;
            }
            setCategories(result.data.categories);
            setNotice({
              type: 'success',
              message: `分類「${values.title.trim()}」を追加しました。`,
              highlight: `category-${result.data.id}`,
            });
            closeModal();
            return null;
          }}
          onClose={closeModal}
        />
      )}

      {modal?.type === 'edit-category' && modalCategory && (
        <CategoryFormModal
          initialTitle={modalCategory.title}
          onSubmit={async (values) => {
            // 変更がない場合は保存しない
            if (values.title.trim() === modalCategory.title) {
              closeModal();
              return null;
            }
            const result = await onUpdateCategory(modalCategory.id, values);
            if (!result.ok) {
              return result.error;
            }
            setCategories(result.data.categories);
            setNotice({
              type: 'success',
              message: `分類「${values.title.trim()}」を保存しました。`,
              highlight: `category-${result.data.id}`,
            });
            closeModal();
            return null;
          }}
          onDelete={() => setModal({ type: 'delete-category', categoryId: modalCategory.id })}
          onClose={closeModal}
        />
      )}

      {modal?.type === 'delete-category' && modalCategory && (
        <DeleteModal
          title="分類の削除"
          isDeletable={modalCategory.faqs.length === 0}
          isSubmitFocused
          onSubmit={async () => {
            const result = await onDeleteCategory(modalCategory.id);
            if (!result.ok) {
              return result.error;
            }
            setCategories(result.data);
            setNotice({ type: 'success', message: `分類「${modalCategory.title}」を削除しました。` });
            closeModal();
            return null;
          }}
          onClose={closeModal}
        >
          <p className="rounded border border-gray-700 bg-gray-900/60 px-3 py-2 font-medium break-words">
            {modalCategory.title}
          </p>
          <p className="text-sm text-gray-300">
            {modalCategory.faqs.length > 0
              ? `この分類には${modalCategory.faqs.length}件のQ&Aがあるため、削除できません。`
                + '先にQ&Aを編集して別の分類に移動するか、Q&Aを削除してください。'
              : 'この分類を削除します。この操作は元に戻せません。'}
          </p>
        </DeleteModal>
      )}

      {modal?.type === 'create-faq' && (
        <FaqFormModal
          categories={categories}
          initialValues={{ categoryId: modal.categoryId, question: '', answer: '', isPrivate: false }}
          onSubmit={async (values) => {
            const result = await onCreateFaq(values);
            if (!result.ok) {
              return result.error;
            }
            setCategories(result.data.categories);
            setNotice({
              type: 'success',
              message: `「${values.question.trim()}」を追加しました。`,
              highlight: `faq-${result.data.id}`,
            });
            closeModal();
            return null;
          }}
          onClose={closeModal}
        />
      )}

      {modal?.type === 'edit-faq' && modalFaq && (
        <FaqFormModal
          categories={categories}
          initialValues={toFaqFormState(modalFaq)}
          onSubmit={async (values) => {
            const original = toFaqFormState(modalFaq);
            // 変更がない場合は保存しない
            if (
              values.categoryId === original.categoryId
              && values.question.trim() === original.question
              && values.answer.trim() === original.answer
              && values.isPrivate === original.isPrivate
            ) {
              closeModal();
              return null;
            }
            const result = await onUpdateFaq(modalFaq.id, values);
            if (!result.ok) {
              return result.error;
            }
            setCategories(result.data.categories);
            setNotice({
              type: 'success',
              message: `「${values.question.trim()}」を保存しました。`,
              highlight: `faq-${result.data.id}`,
            });
            closeModal();
            return null;
          }}
          onDelete={() => setModal({ type: 'delete-faq', faqId: modalFaq.id })}
          onClose={closeModal}
        />
      )}

      {modal?.type === 'delete-faq' && modalFaq && (
        <DeleteModal
          title="Q&Aの削除"
          isSubmitFocused
          onSubmit={async () => {
            const result = await onDeleteFaq(modalFaq.id);
            if (!result.ok) {
              return result.error;
            }
            setCategories(result.data);
            setNotice({ type: 'success', message: `「${modalFaq.question}」を削除しました。` });
            closeModal();
            return null;
          }}
          onClose={closeModal}
        >
          <div className="space-y-1 rounded border border-gray-700 bg-gray-900/60 px-3 py-2">
            <p className="font-medium break-words">{modalFaq.question}</p>
            <p className="line-clamp-2 text-xs break-words text-gray-400">{toAnswerExcerpt(modalFaq.answer)}</p>
          </div>
          <p className="text-sm text-gray-300">
            このQ&Aを削除します。この操作は元に戻せません。
            {!modalFaq.isPrivate && '公開ページからも削除されます。'}
          </p>
        </DeleteModal>
      )}

      {/* ヘッダー */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl">Q&A管理</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-400">
            <span>
              全{allFaqs.length}件のQ&A
              {privateCount > 0 && `（うち非公開${privateCount}件）`}
            </span>
            <NewTabLink href="/faq" size="sm">公開ページを表示</NewTabLink>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setModal({ type: 'create-category' })}
            className={SECONDARY_BUTTON_CLASS_NAME}
          >
            <FolderPlus className="h-4 w-4" aria-hidden />
            分類を追加
          </button>
          {categories.length > 0 && (
            <button
              type="button"
              onClick={() => setModal({ type: 'create-faq', categoryId: categories[0].id })}
              className={PRIMARY_BUTTON_CLASS_NAME}
            >
              <Plus className="h-4 w-4" aria-hidden />
              新規Q&A
            </button>
          )}
        </div>
      </div>

      {/* 操作結果の通知 */}
      <div aria-live="polite" className="empty:hidden">
        {notice && (
          <Alert type={notice.type} size="sm" isLive={false} onClose={() => setNotice(null)}>{notice.message}</Alert>
        )}
      </div>

      {categories.length === 0 ? (
        // 分類が1件もない場合
        <EmptyState
          icon={MessageCircleQuestionMark}
          title="まだ分類がありません"
          description="Q&Aは分類ごとに表示します。まず「入会について」などの分類を追加してください。"
        >
          <button
            type="button"
            onClick={() => setModal({ type: 'create-category' })}
            className={`${PRIMARY_BUTTON_CLASS_NAME} text-sm`}
          >
            <FolderPlus className="h-4 w-4" aria-hidden />
            分類を追加
          </button>
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          {categories.map((category, categoryIndex) => (
            <section
              key={category.id}
              aria-labelledby={`faq-category-${category.id}`}
              className={
                'overflow-hidden rounded-lg border transition-colors duration-700 '
                + (notice?.highlight === `category-${category.id}` ? 'border-emerald-500/60' : 'border-gray-700')
              }
            >
              <div className="flex items-center gap-2 border-b border-gray-700 bg-gray-800/60 py-2 pr-2 pl-4">
                <h2 id={`faq-category-${category.id}`} className="min-w-0 flex-1 font-semibold break-words">
                  {category.title}
                  <span className="ml-2 text-xs font-normal text-gray-400 tabular-nums">{category.faqs.length}件</span>
                </h2>
                <div className="flex shrink-0 sm:gap-0.5">
                  <MoveButtons
                    label={`分類「${category.title}」`}
                    index={categoryIndex}
                    count={categories.length}
                    onMove={(offset) => moveCategory(categoryIndex, offset)}
                  />
                  <IconButton
                    icon={Pen}
                    label={`分類「${category.title}」を編集`}
                    title="分類を編集"
                    onClick={() => setModal({ type: 'edit-category', categoryId: category.id })}
                  />
                  <IconButton
                    icon={Trash2}
                    label={`分類「${category.title}」を削除`}
                    title="分類を削除"
                    isDanger
                    onClick={() => setModal({ type: 'delete-category', categoryId: category.id })}
                  />
                </div>
              </div>

              {category.faqs.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-gray-400">この分類にはまだQ&Aがありません</p>
              ) : (
                <ol className="divide-y divide-gray-800">
                  {category.faqs.map((faq, faqIndex) => (
                    <li
                      key={faq.id}
                      className={
                        'flex items-start gap-3 py-3 pr-2 pl-4 transition-colors duration-700 '
                        + (notice?.highlight === `faq-${faq.id}` ? 'bg-emerald-500/10' : 'hover:bg-gray-800/40')
                      }
                    >
                      <span className="mt-0.5 text-sm font-bold text-emerald-400" aria-hidden>Q.</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <button
                            type="button"
                            onClick={() => setModal({ type: 'edit-faq', faqId: faq.id })}
                            className={
                              'max-w-full text-left font-medium break-words text-gray-100 hover:text-emerald-300'
                            }
                          >
                            {faq.question}
                          </button>
                          {faq.isPrivate && <PrivateBadge />}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs break-words text-gray-400">
                          {toAnswerExcerpt(faq.answer)}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          <time dateTime={faq.updatedAt.toISOString()}>更新: {formatDateTime(faq.updatedAt)}</time>
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap justify-end sm:gap-0.5">
                        <MoveButtons
                          label={`Q&A「${faq.question}」`}
                          index={faqIndex}
                          count={category.faqs.length}
                          onMove={(offset) => moveFaq(category, faqIndex, offset)}
                        />
                        {!faq.isPrivate && (
                          <Link
                            href={`/faq#faq-${faq.id}`}
                            target="_blank"
                            aria-label={`Q&A「${faq.question}」を公開ページで表示`}
                            title="公開ページで表示"
                            className={`${ICON_BUTTON_CLASS_NAME} hover:text-white`}
                          >
                            <ExternalLink className="h-4 w-4" aria-hidden />
                          </Link>
                        )}
                        <IconButton
                          icon={Pen}
                          label={`Q&A「${faq.question}」を編集`}
                          title="編集"
                          onClick={() => setModal({ type: 'edit-faq', faqId: faq.id })}
                        />
                        <IconButton
                          icon={Trash2}
                          label={`Q&A「${faq.question}」を削除`}
                          title="削除"
                          isDanger
                          onClick={() => setModal({ type: 'delete-faq', faqId: faq.id })}
                        />
                      </div>
                    </li>
                  ))}
                </ol>
              )}

              <div className="border-t border-gray-800 px-4 py-2">
                <button
                  type="button"
                  onClick={() => setModal({ type: 'create-faq', categoryId: category.id })}
                  className={
                    'inline-flex items-center gap-1 text-sm text-emerald-400 hover:text-emerald-300 hover:underline'
                  }
                >
                  <Plus className="h-4 w-4" aria-hidden />
                  この分類にQ&Aを追加
                </button>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
