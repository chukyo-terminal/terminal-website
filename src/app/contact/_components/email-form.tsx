// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useState } from 'react';

import { motion } from 'framer-motion';
import { Code, MailCheck } from 'lucide-react';

import { CONTACT_EMAIL_MAX_LENGTH, CONTACT_EMAIL_TURNSTILE, CONTACT_SESSION_TTL_HOURS } from '@/utils/contact';
import { useTurnstile } from '@/utils/use-turnstile';

import ContactHeading from './contact-heading';
import FormField from './form-field';
import { CARD_CLASS_NAME, ERROR_CLASS_NAME, INPUT_CLASS_NAME, PRIMARY_BUTTON_CLASS_NAME } from '../_lib/class-names';

import type { JSX } from 'react';
import type { ActionResult } from '@/types';


type Properties = {
  requestContactLink: (email: string, turnstileToken: string) => Promise<ActionResult<{ email: string }>>;
};


/**
 * お問い合わせフォームの最初の段階（メールアドレスの入力）。
 *
 * 送信すると、入力したメールアドレスに、お問い合わせ内容を入力するための URL が届く。
 *
 * @param param0 - プロパティ
 * @returns フォームの要素
 */
export default function ContactEmailForm({ requestContactLink }: Properties): JSX.Element {
  const [sentTo, setSentTo] = useState<string | null>(null);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="max-w-2xl mx-auto space-y-6 md:space-y-8"
    >
      <ContactHeading icon={Code}>お問い合わせフォーム</ContactHeading>

      {sentTo === null ? (
        <EmailStep requestContactLink={requestContactLink} onSent={setSentTo} />
      ) : (
        <SentNotice email={sentTo} onBack={() => setSentTo(null)} />
      )}
    </motion.div>
  );
}


/**
 * メールアドレスの入力欄と Turnstile のウィジェット。
 *
 * @param param0 - プロパティ
 * @returns フォームの要素
 */
function EmailStep({ requestContactLink, onSent }: Properties & { onSent: (email: string) => void }): JSX.Element {
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { containerRef, status: turnstileStatus, takeToken } = useTurnstile({
    siteKey: process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY ?? '',
    action: CONTACT_EMAIL_TURNSTILE.action,
    cData: CONTACT_EMAIL_TURNSTILE.cdata,
  });
  const canSubmit = turnstileStatus === 'ready' && !isSubmitting;

  return (
    <>
      <div className={CARD_CLASS_NAME}>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            setIsSubmitting(true);
            setError(null);
            try {
              const result = await requestContactLink(email, await takeToken());
              if (result.ok) {
                onSent(result.data.email);
              } else {
                setError(result.error);
              }
            } catch (e) {
              console.error(e);
              setError('エラーが発生しました。時間をおいて再度お試しください。');
            } finally {
              setIsSubmitting(false);
            }
          }}
          className="space-y-4 md:space-y-6"
        >
          <p className="text-sm md:text-base text-gray-300">
            ご入力いただいたメールアドレスに、お問い合わせ内容を入力するためのURLをお送りします。
          </p>

          <FormField label="メールアドレス" htmlFor="email" isRequired>
            <input
              type="email"
              id="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={isSubmitting}
              required
              maxLength={CONTACT_EMAIL_MAX_LENGTH}
              className={INPUT_CLASS_NAME}
              placeholder="example@example.com"
            />
          </FormField>

          <div ref={containerRef} className="flex justify-center"></div>

          <div className="text-xl text-red-500 text-center">
            {turnstileStatus === 'error' && 'YOU ARE A ROBOT!'}
          </div>

          {error && <p role="alert" className={ERROR_CLASS_NAME}>{error}</p>}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!canSubmit}
              className={PRIMARY_BUTTON_CLASS_NAME}
            >
              {isSubmitting ? '送信中...' : 'URLを受け取る'}
            </button>
          </div>
        </form>
      </div>

      <div className="text-xs md:text-sm text-gray-400 text-center">
        <p>※ URLの有効期限は{CONTACT_SESSION_TTL_HOURS}時間です</p>
        <p>※ 48時間以内に返信いたします</p>
      </div>
    </>
  );
}


/**
 * 入力用 URL を送信したことを知らせる。
 *
 * @param param0 - 送信先のメールアドレスと、入力し直すときの処理
 * @returns 要素
 */
function SentNotice({ email, onBack }: { email: string; onBack: () => void }): JSX.Element {
  return (
    <div role="status" className={`${CARD_CLASS_NAME} space-y-4`}>
      <h2 className="text-xl md:text-2xl font-bold text-emerald-400 flex items-center">
        <MailCheck className="mr-2 h-6 w-6" aria-hidden />
        メールを送信しました
      </h2>
      <p className="text-sm md:text-base text-gray-300">
        <span className="font-mono text-gray-100 break-all">{email}</span> 宛てに、お問い合わせ内容を入力するためのURLをお送りしました。
        メールに記載されたURLを開き、お問い合わせ内容をご入力ください。
      </p>
      <ul className="list-disc pl-5 text-xs md:text-sm text-gray-400 space-y-1">
        <li>URLの有効期限は{CONTACT_SESSION_TTL_HOURS}時間です。</li>
        <li>メールが届かない場合は、迷惑メールフォルダをご確認いただくか、メールアドレスに誤りがないかご確認ください。</li>
      </ul>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onBack}
          className={'px-4 md:px-6 py-2 border border-gray-600 hover:bg-gray-700 text-gray-200 '
            + 'font-medium rounded-md transition-colors duration-200 text-sm md:text-base'}
        >
          メールアドレスを入力し直す
        </button>
      </div>
    </div>
  );
}
