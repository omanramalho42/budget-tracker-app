'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, Lock, RotateCcw } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'

import { MoneyWorld } from '@/components/diagnosis/money-world'
import {
  clearDraft,
  readDraft,
  saveDraft,
} from '@/components/diagnosis/saved-diagnosis'
import { stepText, wholeMoney } from '@/components/diagnosis/step-text'
import { TransitionLink } from '@/components/screen-transition'
import {
  answersSchema,
  AREAS,
  DEBTS,
  diagnose,
  GOALS,
  HABITS,
  LEAKS,
  RESERVES,
  type Answers,
} from '@/lib/diagnosis'
import { plans } from '@/lib/plan-catalog'
import { planChoicePath } from '@/lib/plan-choice'
import { cn } from '@/lib/utils'

const MONEY = ['income', 'essentials', 'extras'] as const
type MoneyQuestion = (typeof MONEY)[number]
const CHOICES = {
  goal: GOALS,
  leak: LEAKS,
  debt: DEBTS,
  reserve: RESERVES,
  habit: HABITS,
} as const
type Question = MoneyQuestion | keyof typeof CHOICES

const ORDER: Question[] = [
  'goal',
  'income',
  'essentials',
  'extras',
  'leak',
  'debt',
  'reserve',
  'habit',
]
const questionsFor = (answers: Partial<Answers>) =>
  ORDER.filter((question) => question !== 'leak' || answers.extras !== 0)
const isMoney = (question: Question): question is MoneyQuestion =>
  (MONEY as readonly string[]).includes(question)

const focus =
  'focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#5a2be2]'
const primary = cn(
  focus,
  'inline-flex min-h-14 touch-manipulation items-center justify-center rounded-2xl bg-[#1a0b47] px-7 text-center text-lg font-bold text-white transition-colors hover:bg-[#3a1899]',
)
const quiet = cn(
  focus,
  'inline-flex min-h-11 items-center gap-2 rounded-lg font-bold underline-offset-4 hover:underline',
)

/** Quiz da página pública: cada resposta constrói uma parte da ilha. */
export function MoneyQuiz({
  currency,
  monthlyPrice,
  signedIn,
}: {
  currency: Answers['currency']
  /** Preço mensal do plano mais em conta, em reais, se a Stripe respondeu. */
  monthlyPrice?: number
  signedIn: boolean
}) {
  const t = useTranslations('Diagnosis')
  const locale = useLocale()
  const reduced = useReducedMotion()
  const [answers, setAnswers] = useState<Partial<Answers>>({ currency })
  // 0 é a abertura; depois, uma pergunta por passo; por fim, o resultado
  const [step, setStep] = useState(0)
  const panel = useRef<HTMLDivElement>(null)
  const moved = useRef(false)

  const questions = questionsFor(answers)
  const question = step > 0 ? questions[step - 1] : undefined
  const finished =
    step > questions.length ? answersSchema.safeParse(answers) : null
  const result = finished?.success ? diagnose(finished.data) : null

  useEffect(() => {
    const draft = readDraft()
    if (!draft) return
    const total = questionsFor(draft.answers).length
    const complete = answersSchema.safeParse(draft.answers).success
    setAnswers(draft.answers)
    setStep(Math.min(Math.max(0, draft.step), complete ? total + 1 : total))
  }, [])

  // a pergunta nova recebe o foco, menos na primeira vez que a página abre
  useEffect(() => {
    if (!moved.current) return
    const title = panel.current?.querySelector<HTMLElement>('[data-title]')
    title?.focus({ preventScroll: true })
    const box = panel.current?.getBoundingClientRect()
    if (box && (box.top < 64 || box.top > innerHeight * 0.75))
      panel.current?.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        block: 'nearest',
      })
  }, [step, reduced])

  function go(next: number, changed = answers) {
    moved.current = true
    setAnswers(changed)
    setStep(next)
    saveDraft(changed, next)
  }

  function answer(change: Partial<Answers>) {
    const changed = { ...answers, ...change }
    if (changed.extras === 0) delete changed.leak
    go(step + 1, changed)
  }

  function restart() {
    clearDraft()
    moved.current = true
    setAnswers({ currency })
    setStep(0)
  }

  return (
    <div className="mx-auto grid max-w-6xl items-center gap-6 lg:grid-cols-2 lg:gap-12">
      <MoneyWorld
        answers={answers}
        health={result?.score ?? null}
        label={result ? t('worldPicture', { score: result.score }) : undefined}
        className="mx-auto w-full max-w-md lg:max-w-none"
      />
      <div
        ref={panel}
        // o Monny das novidades espera a pessoa sair daqui para voar
        data-busy={step > 0 || undefined}
        className="scroll-mt-20 rounded-[2rem] bg-white p-5 sm:p-8 lg:min-h-[34rem]"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={result ? 'result' : (question ?? 'intro')}
            initial={reduced ? false : { opacity: 0, x: 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? undefined : { opacity: 0, x: -20 }}
            transition={{ duration: reduced ? 0 : 0.18 }}
          >
            {result && finished?.success ? (
              <Result
                answers={finished.data}
                result={result}
                monthlyPrice={monthlyPrice}
                signedIn={signedIn}
                onRestart={restart}
              />
            ) : question ? (
              <>
                <div className="flex min-h-11 items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => go(step - 1)}
                    className={quiet}
                  >
                    <ArrowLeft aria-hidden className="size-5" />
                    {t('back')}
                  </button>
                  <p className="text-sm font-semibold tabular-nums">
                    {t('stepOf', { step, total: questions.length })}
                  </p>
                </div>
                <div
                  aria-hidden
                  className="mt-2 h-2 overflow-hidden rounded-full bg-[#e6dcff]"
                >
                  <div
                    className="h-full origin-left rounded-full bg-[#ff8a2b] transition-transform duration-300"
                    style={{ transform: `scaleX(${step / questions.length})` }}
                  />
                </div>
                {isMoney(question) ? (
                  <MoneyStep
                    question={question}
                    currency={answers.currency ?? currency}
                    value={answers[question]}
                    onAnswer={(value) => answer({ [question]: value })}
                  />
                ) : (
                  <fieldset className="mt-6">
                    <legend
                      data-title
                      tabIndex={-1}
                      className="text-balance text-2xl font-black leading-tight tracking-tight outline-none sm:text-3xl"
                    >
                      {t(`${question}Ask`)}
                    </legend>
                    <div className="mt-5 grid gap-2.5">
                      {CHOICES[question].map((option) => (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={answers[question] === option}
                          onClick={() => answer({ [question]: option })}
                          className={cn(
                            focus,
                            'min-h-14 touch-manipulation rounded-2xl px-5 py-3 text-left text-lg font-semibold transition-colors',
                            answers[question] === option
                              ? 'bg-[#5a2be2] text-white'
                              : 'bg-[#f3eeff] active:bg-[#e0d3ff] [@media(hover:hover)]:hover:bg-[#e0d3ff]',
                          )}
                        >
                          {t(`${question}_${option}` as 'goal_reserve')}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}
              </>
            ) : (
              <div className="flex flex-col justify-center lg:min-h-[30rem]">
                <h2
                  data-title
                  tabIndex={-1}
                  className="text-balance text-4xl font-black leading-[1.05] tracking-tight outline-none sm:text-5xl"
                >
                  {t('title')}
                </h2>
                <p className="mt-4 text-lg">{t('text')}</p>
                <button
                  type="button"
                  onClick={() => go(1)}
                  className={cn(primary, 'mt-7 sm:self-start')}
                >
                  {t('begin')}
                </button>
                <p className="mt-6 text-sm leading-relaxed">
                  {t('promise')} {t('privacy')}
                </p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

function MoneyStep({
  question,
  currency,
  value,
  onAnswer,
}: {
  question: MoneyQuestion
  currency: string
  value?: number
  onAnswer: (value: number) => void
}) {
  const t = useTranslations('Diagnosis')
  const money = wholeMoney(useLocale(), currency)
  const id = useId()
  const [amount, setAmount] = useState(value)
  const [missing, setMissing] = useState(false)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (question === 'income' && !amount) return setMissing(true)
    onAnswer(amount ?? 0)
  }

  return (
    <form onSubmit={submit} noValidate className="mt-6">
      <label
        htmlFor={id}
        className="block text-balance text-2xl font-black leading-tight tracking-tight sm:text-3xl"
      >
        {t(`${question}Ask`)}
      </label>
      <p id={`${id}-help`} className="mt-2">
        {t(`${question}Help`)}
      </p>
      <div className="mt-6 flex items-baseline gap-3 border-b-4 border-[#5a2be2] pb-1">
        <input
          id={id}
          data-title
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={money.format(0)}
          value={amount === undefined ? '' : money.format(amount)}
          aria-describedby={`${id}-help ${id}-error`}
          aria-invalid={missing}
          onChange={(event) => {
            const { value: text } = event.target
            let digits = text.replace(/\D/g, '')
            // com o símbolo depois do número, apagar tira o símbolo, não um dígito
            const deleting =
              (event.nativeEvent as InputEvent).inputType ===
              'deleteContentBackward'
            if (deleting && amount !== undefined && Number(digits) === amount)
              digits = digits.slice(0, -1)
            setMissing(false)
            setAmount(digits ? Number(digits.slice(0, 9)) : undefined)
          }}
          className="w-full min-w-0 bg-transparent text-4xl font-black tabular-nums tracking-tight outline-none placeholder:text-[#1a0b47]/50 sm:text-5xl"
        />
        <span className="shrink-0 font-semibold">{t('perMonth')}</span>
      </div>
      <p
        id={`${id}-error`}
        role="alert"
        className="mt-2 min-h-6 font-semibold text-[#b3123f]"
      >
        {missing && t('incomeFirst')}
      </p>
      <button type="submit" className={cn(primary, 'mt-3 w-full sm:w-auto')}>
        {t('next')}
      </button>
    </form>
  )
}

function Result({
  answers,
  result,
  monthlyPrice,
  signedIn,
  onRestart,
}: {
  answers: Answers
  result: ReturnType<typeof diagnose>
  monthlyPrice?: number
  signedIn: boolean
  onRestart: () => void
}) {
  const t = useTranslations('Diagnosis')
  const locale = useLocale()
  const money = wholeMoney(locale, answers.currency)
  const { left, score, areas, level, monthly, cap, steps } = result
  const [first, ...rest] = steps
  const category = answers.leak ? t(`leak_${answers.leak}`) : ''
  const cta = cn(
    primary,
    'mt-5 w-full bg-[#ff8a2b] text-[#1a0b47] hover:bg-[#ffa65c]',
  )

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <h2
          data-title
          tabIndex={-1}
          className="text-balance text-2xl font-black leading-tight tracking-tight outline-none sm:text-3xl"
        >
          {t(`level_${level}`)}
        </h2>
        <p className="shrink-0 text-right leading-none">
          <span className="sr-only">{t('yourScore')} </span>
          <b className="text-6xl font-black tabular-nums tracking-tighter text-[#5a2be2]">
            {score}
          </b>
          <span className="mt-1 block text-sm font-semibold">{t('outOf')}</span>
        </p>
      </div>
      <p className="mt-2">
        {Math.round(left) === 0
          ? t('evenLine')
          : t(left > 0 ? 'leftLine' : 'shortLine', {
              amount: money.format(Math.abs(left)),
            })}
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-x-5 gap-y-3">
        {AREAS.map((area) => (
          <div key={area}>
            <div className="flex justify-between gap-2 text-sm font-semibold">
              <dt>{t(`area_${area}`)}</dt>
              <dd className="tabular-nums">{areas[area]}</dd>
            </div>
            <div
              aria-hidden
              className="mt-1 h-2 overflow-hidden rounded-full bg-[#e6dcff]"
            >
              <div
                className={cn(
                  'h-full rounded-full',
                  areas[area] < 50 ? 'bg-[#ff8a2b]' : 'bg-[#12a37c]',
                )}
                style={{ width: `${areas[area]}%` }}
              />
            </div>
          </div>
        ))}
      </dl>

      <div className="mt-6 rounded-2xl bg-[#6ff0d0] p-4">
        <h3 className="text-sm font-semibold">{t('startHere')}</h3>
        <p className="mt-1 text-lg font-bold leading-snug">
          {stepText(t, first, { leak: answers.leak, monthly, cap, money })}
        </p>
      </div>

      <h3 className="mt-6 text-lg font-extrabold">{t('lockedTitle')}</h3>
      <ul className="mt-2 grid gap-1.5">
        {rest.map((step) => (
          <li key={step} className="flex items-center gap-3">
            <Lock aria-hidden className="size-4 shrink-0 text-[#5a2be2]" />
            {step === 'cap'
              ? t('locked_cap', { category })
              : t(`locked_${step}`)}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm leading-relaxed">{t('lockedText')}</p>

      {signedIn ? (
        // o app confere se já existe um plano antes de pedir a assinatura
        <Link href="/diagnostico" className={cta}>
          {t('openInApp')}
        </Link>
      ) : (
        <>
          <TransitionLink
            href={`/sign-up?redirect_url=${encodeURIComponent(
              planChoicePath({ plan: 'PREMIUM', months: 1 }),
            )}`}
            opening="signUp"
            className={cta}
          >
            {t('subscribe')}
          </TransitionLink>
          <p className="mt-3 text-sm">
            {monthlyPrice
              ? t('priceLine', {
                  plan: plans.PREMIUM.label,
                  price: new Intl.NumberFormat(locale, {
                    style: 'currency',
                    currency: 'BRL',
                  }).format(monthlyPrice),
                })
              : t('noPriceLine')}
          </p>
        </>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6">
        <button type="button" onClick={onRestart} className={quiet}>
          <RotateCcw aria-hidden className="size-4" />
          {t('again')}
        </button>
        {!signedIn && (
          <a href="#precos" className={quiet}>
            {t('comparePlans')}
          </a>
        )}
      </div>
      <p className="mt-2 text-sm text-[#1a0b47]/75">{t('estimate')}</p>
    </div>
  )
}
