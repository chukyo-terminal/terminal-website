// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { motion } from 'framer-motion';
import { Code } from 'lucide-react';

import {
  CONTACT_CONTENT_MAX_LENGTH, CONTACT_NAME_MAX_LENGTH, CONTACT_SESSION_INVALID_MESSAGE, CONTACT_SUBJECT_MAX_LENGTH,
} from '@/utils/contact';
import { formatDateTime } from '@/utils/date';

import ContactHeading from '../../_components/contact-heading';
import FormField from '../../_components/form-field';
import {
  CARD_CLASS_NAME, ERROR_CLASS_NAME, INPUT_CLASS_NAME, PRIMARY_BUTTON_CLASS_NAME,
} from '../../_lib/class-names';

import type { JSX } from 'react';
import type { ContactDetailsFormValues } from '@/utils/contact';
import type { ActionResult } from '@/types';


type Properties = {
  /** 確認済みのメールアドレス */
  email: string;
  /** 入力用 URL の有効期限（ISO 8601 形式） */
  expiresAt: string;
  submitContact: (values: ContactDetailsFormValues) => Promise<ActionResult>;
};


/**
 * お問い合わせフォームの2番目の段階（お問い合わせ内容の入力）。
 *
 * @param param0 - プロパティ
 * @returns フォームの要素
 */
export default function ContactDetailsForm({ email, expiresAt, submitContact }: Properties): JSX.Element {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="max-w-2xl mx-auto space-y-6 md:space-y-8"
    >
      <ContactHeading icon={Code}>お問い合わせフォーム</ContactHeading>

      <div className={CARD_CLASS_NAME}>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            setIsSubmitting(true);
            setError(null);
            try {
              const result = await submitContact({ name, subject, content });
              if (result.ok) {
                router.replace('/contact/thanks');
                return;
              }
              setError(result.error);
            } catch (e) {
              console.error(e);
              setError('エラーが発生しました。時間をおいて再度お試しください。');
            }
            setIsSubmitting(false);
          }}
          className="space-y-4 md:space-y-6"
        >
          <FormField label="メールアドレス" htmlFor="email">
            <input
              type="email"
              id="email"
              value={email}
              readOnly
              className={`${INPUT_CLASS_NAME} text-gray-400! cursor-default`}
            />
            <p className="mt-1 text-xs text-gray-400">
              確認済みのメールアドレスです。このURLの有効期限は {formatDateTime(new Date(expiresAt))} です。
            </p>
          </FormField>

          <FormField label="お名前" htmlFor="name" isRequired>
            <input
              type="text"
              id="name"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={isSubmitting}
              required
              maxLength={CONTACT_NAME_MAX_LENGTH}
              className={INPUT_CLASS_NAME}
              placeholder="中京 太郎"
            />
          </FormField>

          <FormField label="件名" htmlFor="subject" isRequired>
            <input
              type="text"
              id="subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              disabled={isSubmitting}
              required
              maxLength={CONTACT_SUBJECT_MAX_LENGTH}
              className={INPUT_CLASS_NAME}
              placeholder="件名をご記入ください"
            />
          </FormField>

          <FormField label="お問い合わせ内容" htmlFor="message" isRequired>
            <textarea
              id="message"
              rows={6}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              disabled={isSubmitting}
              required
              maxLength={CONTACT_CONTENT_MAX_LENGTH}
              className={INPUT_CLASS_NAME}
              placeholder="お問い合わせ内容をご記入ください"
            ></textarea>
          </FormField>

          {error && (
            <div role="alert" className={`${ERROR_CLASS_NAME} space-y-2`}>
              <p>{error}</p>
              {error === CONTACT_SESSION_INVALID_MESSAGE && (
                <p>
                  入力した内容は、このページを閉じると失われます。必要に応じて控えてから、
                  <Link href="/contact" className="underline hover:text-red-200">メールアドレスの入力</Link>
                  に戻ってください。
                </p>
              )}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className={PRIMARY_BUTTON_CLASS_NAME}
            >
              {isSubmitting ? '送信中...' : '送信する'}
            </button>
          </div>
        </form>
      </div>

      <div className="text-xs md:text-sm text-gray-400 text-center">
        <p>※ 必須項目は必ずご記入ください</p>
        <p>※ 48時間以内に返信いたします</p>
      </div>
    </motion.div>
  );
}
