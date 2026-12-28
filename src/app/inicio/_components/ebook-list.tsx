'use client'

import { useEffect, useRef, useState } from 'react'
import { useFormState, useFormStatus } from 'react-dom'
import { Download, MessageCircle } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'

import { PhoneInput } from '@/components/phone-input'
import { DEFAULT_LANGUAGE, parseLocale } from '@/i18n/config'
import { leadFiles, leadTexts } from '@/lib/lead-gifts'
import { cn } from '@/lib/utils'

import { joinEbookList, type JoinState } from '../actions'
import { MoneyButton } from './money-button'
import { Parallax } from './reveal'

const focus =
  'focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#5a2be2]'
const action = cn(
  focus,
  'flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl px-6 text-lg font-bold transition-colors',
)
const field = cn(
  focus,
  'mt-1.5 block min-h-14 w-full rounded-2xl border-2 border-[#1a0b47]/25 bg-white px-4 text-lg text-[#1a0b47] placeholder:text-[#1a0b47]/60 aria-[invalid=true]:border-[#c0203a]',
)

function SubmitButton() {
  const t = useTranslations('EbookList')
  const { pending } = useFormStatus()
  return (
    <button
      disabled={pending}
      className={cn(
        action,
        'bg-[#ff8a2b] text-[#1a0b47] hover:bg-[#ffa65c] disabled:cursor-wait disabled:opacity-70',
      )}
    >
      {t(pending ? 'sending' : 'submit')}
    </button>
  )
}

/** Troca o email e o telefone pelo ebook, com o trailer e o teste grátis. */
export function EbookList({
  signedIn,
  whatsapp,
  days,
}: {
  signedIn: boolean
  /** Número do app, só com dígitos. Sem ele, não há botão de WhatsApp. */
  whatsapp: string | null
  days: number
}) {
  const t = useTranslations('EbookList')
  const language = parseLocale(useLocale())?.language ?? DEFAULT_LANGUAGE
  const [state, submit] = useFormState<JoinState, FormData>(joinEbookList, {
    status: 'idle',
  })
  const form = useRef<HTMLFormElement>(null)
  const done = useRef<HTMLHeadingElement>(null)
  const [phone, setPhone] = useState('')
  const { status, error } = state

  // `state` é outro a cada envio, então o mesmo erro volta a chamar atenção
  useEffect(() => {
    if (state.status === 'joined') done.current?.focus()
    else if (state.error)
      form.current
        ?.querySelector<HTMLInputElement>(
          // o campo visível do telefone não leva o código do país
          state.error === 'phone' ? '#lista-telefone' : `[name="${state.error}"]`,
        )
        ?.focus()
  }, [state])

  const invalid = (name: JoinState['error']) => ({
    'aria-invalid': error === name,
    'aria-describedby': error === name ? 'lista-erro' : undefined,
  })

  return (
    <section
      id="lista"
      className="scroll-mt-16 overflow-hidden bg-[#6229dc] px-5 py-20 sm:px-8 sm:py-28"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
        <Parallax speed={28} turn={2}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={leadFiles.cover}
            alt={t('cover')}
            width={900}
            height={1276}
            loading="lazy"
            className="mx-auto w-[min(62vw,24rem)] -rotate-3 rounded-2xl shadow-[0_40px_60px_-24px_#1a0b47]"
          />
        </Parallax>
        <div>
          <h2 className="text-balance text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">
            {t('title')}
          </h2>
          <p className="mt-4 max-w-prose text-lg text-violet-50">
            {t('text', { days })}
          </p>
          <div className="mt-8 rounded-[2rem] bg-[#f3eeff] p-5 text-[#1a0b47] sm:p-8">
            {status === 'joined' ? (
              <div>
                <h3
                  ref={done}
                  tabIndex={-1}
                  className="text-2xl font-extrabold outline-none sm:text-3xl"
                >
                  {t('doneTitle')}
                </h3>
                <p className="mt-2 max-w-prose">{t('doneText')}</p>
                <div className="mt-6 space-y-3">
                  <a
                    href={leadFiles.ebook}
                    download
                    className={cn(
                      action,
                      'bg-[#ff8a2b] text-[#1a0b47] hover:bg-[#ffa65c]',
                    )}
                  >
                    <Download aria-hidden className="size-5 shrink-0" />
                    {t('download')}
                  </a>
                  {whatsapp && (
                    <a
                      href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(leadTexts[language].request)}`}
                      target="_blank"
                      rel="noreferrer"
                      className={cn(
                        action,
                        'border-2 border-[#1a0b47] hover:bg-white',
                      )}
                    >
                      <MessageCircle aria-hidden className="size-5 shrink-0" />
                      {t('whatsapp')}
                    </a>
                  )}
                  {!signedIn && (
                    <MoneyButton
                      href="/sign-up"
                      skin="bg-[#1a0b47]"
                      className={cn(
                        focus,
                        'min-h-14 w-full px-6 text-lg font-bold text-white',
                      )}
                    >
                      {t('start', { days })}
                    </MoneyButton>
                  )}
                </div>
              </div>
            ) : (
              <form ref={form} action={submit} noValidate className="grid gap-5">
                <label className="block font-bold">
                  {t('email')}
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    required
                    placeholder={t('emailExample')}
                    className={field}
                    {...invalid('email')}
                  />
                </label>
                <div>
                  <label htmlFor="lista-telefone" className="block font-bold">
                    {t('phone')}
                  </label>
                  <div className="mt-1.5">
                    <PhoneInput
                      id="lista-telefone"
                      value={phone}
                      onChange={setPhone}
                      autoComplete="tel-national"
                      required
                      className={cn(field, 'mt-0 h-14 flex-1')}
                      countryClassName={cn(
                        focus,
                        'h-14 rounded-2xl border-2 border-[#1a0b47]/25 bg-white px-4 text-lg text-[#1a0b47] hover:bg-violet-50 hover:text-[#1a0b47]',
                      )}
                      {...invalid('phone')}
                    />
                  </div>
                  <input type="hidden" name="phone" value={phone} />
                </div>
                <div hidden>
                  <input name="website" tabIndex={-1} autoComplete="off" />
                </div>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 leading-snug">
                  <input
                    name="consent"
                    type="checkbox"
                    required
                    className={cn(
                      focus,
                      'mt-0.5 size-6 shrink-0 cursor-pointer accent-[#5a2be2]',
                    )}
                    {...invalid('consent')}
                  />
                  <span>{t('consent')}</span>
                </label>
                <p
                  id="lista-erro"
                  role="alert"
                  className="font-bold text-[#a3162e] empty:hidden"
                >
                  {error && t(`errors.${error}`)}
                </p>
                <SubmitButton />
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
