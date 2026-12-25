'use client'

import { useEffect, useRef, useState } from 'react'
import { useFormState, useFormStatus } from 'react-dom'
import { useTranslations } from 'next-intl'

import type { Answers } from '@/lib/diagnosis'
import { cn } from '@/lib/utils'

import { saveQuizLead } from '../actions'

const focus =
  'focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#5a2be2]'

function SubmitButton() {
  const t = useTranslations('QuizLead')
  const { pending } = useFormStatus()
  return (
    <button
      disabled={pending}
      className={cn(
        focus,
        'min-h-14 w-full touch-manipulation rounded-2xl bg-[#ff8a2b] px-7 text-lg font-bold transition-colors hover:bg-[#ffa65c] disabled:cursor-wait disabled:opacity-70',
      )}
    >
      {t(pending ? 'sending' : 'submit')}
    </button>
  )
}

/** Pede o email antes do resultado. Quem não quiser deixar vê do mesmo jeito. */
export function LeadStep({
  answers,
  onDone,
}: {
  answers: Answers
  onDone: () => void
}) {
  const t = useTranslations('QuizLead')
  const [state, submit] = useFormState(saveQuizLead.bind(null, answers), {
    status: 'idle',
  })
  const form = useRef<HTMLFormElement>(null)
  const { status } = state
  const [edited, setEdited] = useState(false)
  // o erro some quando a pessoa começa a corrigir
  const error = edited ? undefined : state.error

  // `state` é outro a cada envio, então o mesmo erro volta a chamar atenção
  useEffect(() => {
    setEdited(false)
    if (state.status === 'saved') onDone()
    else if (state.error)
      form.current
        ?.querySelector<HTMLInputElement>(`[name="${state.error}"]`)
        ?.focus()
    // onDone muda a cada desenho da página; só um envio novo importa
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  const invalid = (name: typeof error) => ({
    'aria-invalid': error === name,
    'aria-describedby': error === name ? 'quiz-email-erro' : undefined,
  })

  return (
    <div className="flex flex-col justify-center lg:min-h-[30rem]">
      <h2
        data-title
        tabIndex={-1}
        className="text-balance text-3xl font-black leading-[1.05] tracking-tight outline-none sm:text-4xl"
      >
        {t('title')}
      </h2>
      <p className="mt-3 text-lg">{t('text')}</p>
      <form
        ref={form}
        action={submit}
        onChange={() => setEdited(true)}
        noValidate
        className="mt-6 grid gap-5"
      >
        <label className="block font-bold">
          {t('email')}
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            placeholder={t('example')}
            className={cn(
              focus,
              'mt-1.5 block min-h-14 w-full rounded-2xl border-2 border-[#1a0b47]/25 bg-white px-4 text-lg placeholder:text-[#1a0b47]/60 aria-[invalid=true]:border-[#c0203a]',
            )}
            {...invalid('email')}
          />
        </label>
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
          id="quiz-email-erro"
          role="alert"
          className="font-bold text-[#a3162e] empty:hidden"
        >
          {error && t(`errors.${error}`)}
        </p>
        <SubmitButton />
      </form>
      <button
        type="button"
        onClick={onDone}
        disabled={status === 'saved'}
        className={cn(
          focus,
          'mt-3 min-h-11 rounded-lg font-bold underline-offset-4 hover:underline',
        )}
      >
        {t('skip')}
      </button>
    </div>
  )
}
