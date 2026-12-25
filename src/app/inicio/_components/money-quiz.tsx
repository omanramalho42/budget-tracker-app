'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, Check, Lock, RotateCcw } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'

import { MoneyWorld } from '@/components/diagnosis/money-world'
import type { Act } from '@/components/diagnosis/world-monny'
import {
  clearDraft,
  readDraft,
  saveDraft,
} from '@/components/diagnosis/saved-diagnosis'
import { stepText, wholeMoney } from '@/components/diagnosis/step-text'
import {
  OfferCountdown,
  useOfferTime,
} from '@/components/plans/offer-countdown'
import { TrustSeals } from '@/components/plans/trust-seals'
import { TransitionLink } from '@/components/screen-transition'
import {
  answersSchema,
  AREAS,
  BLOCKERS,
  DEBTS,
  diagnose,
  GOALS,
  HABITS,
  IMPULSES,
  INCOME_TYPES,
  LEAKS,
  PEOPLE,
  RESERVES,
  SAVINGS,
  SURPRISES,
  traitsOf,
  type Answers,
  type Trait,
} from '@/lib/diagnosis'
import { offerPrice, plans } from '@/lib/plan-catalog'
import { planChoicePath } from '@/lib/plan-choice'
import { cn } from '@/lib/utils'

import { analyzeAnswers, startQuizOffer } from '../actions'
import { LeadStep } from './lead-step'
import { playSound } from './sounds'

const MONEY = ['income', 'essentials', 'extras'] as const
type MoneyQuestion = (typeof MONEY)[number]
const CHOICES = {
  goal: GOALS,
  people: PEOPLE,
  incomeType: INCOME_TYPES,
  leak: LEAKS,
  impulse: IMPULSES,
  saving: SAVINGS,
  surprise: SURPRISES,
  blocker: BLOCKERS,
  debt: DEBTS,
  reserve: RESERVES,
  habit: HABITS,
} as const
type Question = MoneyQuestion | keyof typeof CHOICES

const ORDER: Question[] = [
  'goal',
  'people',
  'incomeType',
  'income',
  'essentials',
  'extras',
  'leak',
  'impulse',
  'saving',
  'reserve',
  'surprise',
  'debt',
  'habit',
  'blocker',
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
  offerEnd: savedOffer,
  signedIn,
}: {
  currency: Answers['currency']
  /** Preço mensal do plano mais em conta, em centavos, se a Stripe respondeu. */
  monthlyPrice?: number
  /** Fim da oferta que este navegador já ganhou, se ainda vale. */
  offerEnd: number | null
  signedIn: boolean
}) {
  const t = useTranslations('Diagnosis')
  const reduced = useReducedMotion()
  const [answers, setAnswers] = useState<Partial<Answers>>({ currency })
  // 0 é a abertura; depois, uma pergunta por passo; por fim, o resultado
  const [step, setStep] = useState(0)
  const [note, setNote] = useState<string | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  // antes do resultado, quem não tem conta pode pedir uma cópia por email
  const [asking, setAsking] = useState(false)
  const [offerEnd, setOfferEnd] = useState(savedOffer)
  // o Monny bate os dedos no celular enquanto a pessoa digita um valor
  const [typing, setTyping] = useState(false)
  const typingTimer = useRef<ReturnType<typeof setTimeout>>()
  const [beat, setBeat] = useState(0)
  // muda ao recomeçar, para uma análise antiga não aparecer depois
  const attempt = useRef(0)
  const panel = useRef<HTMLDivElement>(null)
  const world = useRef<HTMLDivElement>(null)
  const moved = useRef(false)

  const questions = questionsFor(answers)
  const question = step > 0 ? questions[step - 1] : undefined
  const finished =
    step > questions.length ? answersSchema.safeParse(answers) : null
  const done = finished?.success ? finished.data : null
  const result = done && !analyzing && !asking ? diagnose(done) : null
  // só o que já foi respondido até aqui, mesmo depois de voltar
  const upTo = (count: number) => {
    const known = questions.slice(0, count)
    return Object.fromEntries(
      known.map((key) => [key, answers[key]]),
    ) as Partial<Answers>
  }
  const traits = traitsOf(upTo(step - 1 > 0 ? step - 1 : 0))
  const before = traitsOf(upTo(step - 2 > 0 ? step - 2 : 0))
  const noticed = traits.find((trait) => !before.includes(trait))
  const act: Act = analyzing
    ? { pose: 'digitaA', typing: true }
    : asking
      ? { pose: 'aviso', beat }
      : result
        ? { pose: RESULT_POSE[result.level], beat }
        : question && isMoney(question) && typing
          ? { pose: 'digitaB', typing: true }
          : {
              pose: question
                ? noticed
                  ? TRAIT_POSE[noticed]
                  : 'espera'
                : 'tchau',
              beat,
            }

  useEffect(() => {
    const draft = readDraft()
    if (!draft) return
    const total = questionsFor(draft.answers).length
    const complete = answersSchema.safeParse(draft.answers).success
    // respostas de uma versão anterior do quiz continuam do que falta
    const missing = questionsFor(draft.answers).findIndex(
      (key) => draft.answers[key] === undefined,
    )
    setAnswers(draft.answers)
    setNote(draft.note)
    setStep(
      Math.min(
        Math.max(0, draft.step),
        complete ? total + 1 : missing < 0 ? total : missing + 1,
      ),
    )
  }, [])

  // a pergunta nova recebe o foco, menos na primeira vez que a página abre
  useEffect(() => {
    if (!moved.current) return
    const title = panel.current?.querySelector<HTMLElement>('[data-title]')
    title?.focus({ preventScroll: true })
    const behavior = reduced ? 'auto' : 'smooth'
    // em uma coluna só, a ilha fica logo acima da pergunta, inteira na tela
    if (!matchMedia('(min-width: 1024px)').matches) {
      world.current?.scrollIntoView({ behavior, block: 'start' })
      return
    }
    const box = panel.current?.getBoundingClientRect()
    if (box && (box.top < 64 || box.top > innerHeight * 0.75))
      panel.current?.scrollIntoView({
        behavior,
        block: 'nearest',
      })
  }, [step, analyzing, asking, reduced])

  function go(next: number, changed = answers) {
    moved.current = true
    setAnswers(changed)
    setStep(next)
    saveDraft(changed, next)
  }

  function answer(change: Partial<Answers>) {
    const changed = { ...answers, ...change }
    if (changed.extras === 0) delete changed.leak
    clearTimeout(typingTimer.current)
    setTyping(false)
    setBeat((now) => now + 1)
    const news = traitsOf(changed).find((trait) => !traits.includes(trait))
    playSound(
      news && TRAIT_POSE[news] === 'susto'
        ? 'startle'
        : change.income
          ? 'moneyIn'
          : change.extras || change.leak
            ? 'moneyOut'
            : 'boing',
    )
    go(step + 1, changed)
    const complete = answersSchema.safeParse(changed)
    if (step === questionsFor(changed).length && complete.success)
      analyze(complete.data)
  }

  async function analyze(done: Answers) {
    const current = ++attempt.current
    setNote(null)
    setAnalyzing(true)
    // sem preço à venda, o tempo passaria sem a pessoa poder usar o desconto
    if (monthlyPrice)
      startQuizOffer()
        .then(setOfferEnd)
        .catch(() => {})
    const [written] = await Promise.all([
      Promise.race([
        analyzeAnswers(done).catch(() => null),
        wait(12_000).then(() => null),
      ]),
      wait(ANALYSIS.length * STAGE_TIME),
    ])
    if (current !== attempt.current) return
    setNote(written)
    setAnalyzing(false)
    if (signedIn) reveal(done)
    else {
      setAsking(true)
      setBeat((now) => now + 1)
      playSound('boing')
    }
    if (written) saveDraft(done, questionsFor(done).length + 1, written)
  }

  function reveal(done: Answers) {
    setAsking(false)
    setBeat((now) => now + 1)
    playSound(diagnose(done).score < 55 ? 'whoosh' : 'party')
  }

  function restart() {
    clearDraft()
    attempt.current++
    setNote(null)
    setAsking(false)
    moved.current = true
    setAnswers({ currency })
    setStep(0)
  }

  return (
    <div className="mx-auto grid max-w-6xl items-center gap-4 lg:grid-cols-2 lg:gap-12">
      <div
        ref={world}
        className={cn(
          'mx-auto w-full scroll-mt-20 lg:max-w-none',
          // menor no celular durante as perguntas, para tudo caber na tela
          question || analyzing || asking ? 'max-w-[15rem]' : 'max-w-md',
          result && 'lg:sticky lg:top-24 lg:self-start',
        )}
      >
        <MoneyWorld
          answers={answers}
          health={result?.score ?? null}
          monny={act}
          label={
            result ? t('worldPicture', { score: result.score }) : undefined
          }
          className="w-full"
        />
      </div>
      {traits.length > 0 && (
        // no celular fica depois da pergunta, para não empurrá-la para baixo
        <div className="order-last lg:col-span-2 lg:text-center">
          <h3 className="font-bold">
            {t(result ? 'yourProfile' : 'profileForming')}
          </h3>
          <ul className="mt-3 flex flex-wrap gap-2 lg:justify-center">
            {traits.map((trait) => (
              <motion.li
                key={trait}
                initial={reduced ? false : { scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="rounded-full bg-[#1a0b47] px-4 py-2 text-sm font-semibold text-white"
              >
                {t(`trait_${trait}`)}
              </motion.li>
            ))}
          </ul>
        </div>
      )}
      <div
        ref={panel}
        // o Monny das novidades espera a pessoa sair daqui para voar
        data-busy={step > 0 || undefined}
        className="scroll-mt-20 rounded-[2rem] bg-white p-5 sm:p-8 lg:min-h-[34rem]"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={
              analyzing
                ? 'analyzing'
                : asking
                  ? 'asking'
                  : result
                    ? 'result'
                    : (question ?? 'intro')
            }
            initial={reduced ? false : { opacity: 0, x: 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? undefined : { opacity: 0, x: -20 }}
            transition={{ duration: reduced ? 0 : 0.18 }}
          >
            {analyzing ? (
              <Analyzing />
            ) : asking && done ? (
              <LeadStep answers={done} onDone={() => reveal(done)} />
            ) : result && done ? (
              <Result
                answers={done}
                result={result}
                note={note}
                monthlyPrice={monthlyPrice}
                offerEnd={offerEnd}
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
                {noticed && (
                  <div className="mt-5 flex items-center gap-3 rounded-2xl bg-[#6ff0d0] p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/monny/rosto.webp"
                      alt="Monny"
                      width={48}
                      height={48}
                      className="size-12 shrink-0 rounded-full object-cover"
                    />
                    <p className="font-semibold leading-snug">
                      <Noticed trait={noticed} answers={answers} />
                    </p>
                  </div>
                )}
                {isMoney(question) ? (
                  <MoneyStep
                    question={question}
                    currency={answers.currency ?? currency}
                    value={answers[question]}
                    onAnswer={(value) => answer({ [question]: value })}
                    onType={() => {
                      setTyping(true)
                      clearTimeout(typingTimer.current)
                      typingTimer.current = setTimeout(
                        () => setTyping(false),
                        1200,
                      )
                    }}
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
                <p className="mt-4 text-lg">
                  {t('text', { count: ORDER.length })}
                </p>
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

const RESULT_POSE = {
  storm: 'duvida',
  cloudy: 'espera',
  clearing: 'fim',
  sunny: 'fim',
} as const
/** A cara que o Monny faz para o que acabou de perceber. */
const TRAIT_POSE: Record<Trait, Act['pose']> = {
  dependents: 'espera',
  unsteady: 'duvida',
  heavyEssentials: 'duvida',
  overspending: 'susto',
  tight: 'duvida',
  roomy: 'fim',
  impulsive: 'susto',
  hardToSave: 'duvida',
  saver: 'fim',
  noReserve: 'duvida',
  protected: 'fim',
  exposed: 'susto',
  lateDebt: 'susto',
  heavyDebt: 'duvida',
  untracked: 'duvida',
  organized: 'fim',
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** O que o Monny percebeu na última resposta. */
function Noticed({
  trait,
  answers,
}: {
  trait: Trait
  answers: Partial<Answers>
}) {
  const t = useTranslations('Diagnosis')
  const locale = useLocale()
  const { income = 0, essentials = 0, extras = 0, currency = 'BRL' } = answers
  return t(`saw_${trait}`, {
    amount: wholeMoney(locale, currency).format(
      Math.abs(income - essentials - extras),
    ),
    percent: income ? Math.round((essentials / income) * 100) : 0,
  })
}

const ANALYSIS = ['flow', 'risk', 'profile', 'plan'] as const
const STAGE_TIME = 1200

/** Enquanto o plano é montado. A última etapa espera a resposta da IA. */
function Analyzing() {
  const t = useTranslations('Diagnosis')
  const [stage, setStage] = useState(0)
  useEffect(() => {
    const timer = setInterval(
      () => setStage((now) => Math.min(now + 1, ANALYSIS.length - 1)),
      STAGE_TIME,
    )
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="flex flex-col items-center justify-center text-center lg:min-h-[30rem]">
      <h2
        data-title
        tabIndex={-1}
        className="text-balance text-2xl font-black leading-tight tracking-tight outline-none sm:text-3xl"
      >
        {t('analyzing')}
      </h2>
      <ul className="mt-6 grid gap-3 text-left text-lg">
        {ANALYSIS.map((name, i) => (
          <li
            key={name}
            className={cn(
              'flex items-center gap-3 transition-colors',
              i === stage && 'font-bold',
              i > stage && 'text-[#1a0b47]/70',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'grid size-7 shrink-0 place-items-center rounded-full',
                i < stage
                  ? 'bg-[#0b7a5f] text-white'
                  : 'border-[3px] border-[#d3c2ff]',
                i === stage && 'border-t-[#5a2be2] motion-safe:animate-spin',
              )}
            >
              {i < stage && <Check className="size-4" />}
            </span>
            {t(`analyze_${name}`)}
          </li>
        ))}
      </ul>
    </div>
  )
}

function MoneyStep({
  question,
  currency,
  value,
  onAnswer,
  onType,
}: {
  question: MoneyQuestion
  currency: string
  value?: number
  onAnswer: (value: number) => void
  onType: () => void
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
            onType()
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
  note,
  monthlyPrice,
  offerEnd,
  signedIn,
  onRestart,
}: {
  answers: Answers
  result: ReturnType<typeof diagnose>
  /** Análise escrita por IA, se houve. */
  note: string | null
  monthlyPrice?: number
  offerEnd: number | null
  signedIn: boolean
  onRestart: () => void
}) {
  const t = useTranslations('Diagnosis')
  const locale = useLocale()
  const o = useTranslations('QuizOffer')
  const time = useOfferTime(offerEnd)
  const brl = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'BRL',
  })
  const money = wholeMoney(locale, answers.currency)
  const { left, score, areas, level, monthly, cap, steps, profile } = result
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

      <div className="mt-5 rounded-2xl bg-[#f3eeff] p-4">
        <h3>
          <span className="block text-sm font-semibold">
            {t('yourProfile')}
          </span>
          <span className="text-xl font-extrabold">
            {t(`profile_${profile}`)}
          </span>
        </h3>
        <p className="mt-1.5 leading-relaxed">
          {note ?? t(`about_${profile}`)}
        </p>
        {note && <p className="mt-2 text-sm">{t('byAi')}</p>}
      </div>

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

      <OfferCountdown left={time} className="mt-5" />
      {monthlyPrice && time !== 0 && (
        <p className="mt-4 leading-snug">
          <s className="tabular-nums text-[#1a0b47]/75">
            {brl.format(monthlyPrice / 100)}
          </s>{' '}
          <b className="text-3xl font-black tabular-nums tracking-tight">
            {brl.format(offerPrice(monthlyPrice) / 100)}
          </b>{' '}
          {o('firstMonth', {
            plan: plans.PREMIUM.label,
            price: brl.format(monthlyPrice / 100),
          })}
        </p>
      )}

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
            {monthlyPrice && time === 0
              ? t('priceLine', {
                  plan: plans.PREMIUM.label,
                  price: brl.format(monthlyPrice / 100),
                })
              : t('noPriceLine')}
          </p>
        </>
      )}
      <TrustSeals className="mt-6" />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6">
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
