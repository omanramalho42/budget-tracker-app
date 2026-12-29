'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ChevronDown,
  ExternalLink,
  Lightbulb,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { MonnyFace } from '@/components/monny'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Textarea } from '@/components/ui/textarea'
import {
  planTotals,
  type GoalQuestion,
  type PlanRequest,
  type SavedPlan,
} from '@/lib/goal-plan'
import { featureCredits } from '@/lib/plan-catalog'
import { formatMoney } from '@/lib/reminders'
import { usePlanErrorToast } from '@/lib/use-plan-error'
import { cn } from '@/lib/utils'

import {
  CheckPlanStep,
  type SavingsGoalWithSummary,
} from '../../_actions/savings'

import { TimesField } from './installment-planner'

const goalsKey = ['savings-goals']

async function request(id: string, body: PlanRequest) {
  const response = await fetch(`/api/savings/${id}/plan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (response.ok) return response
  const { digest } = await response.json().catch(() => ({ digest: undefined }))
  throw Object.assign(new Error('Goal plan failed'), { digest })
}

/** Botão, perguntas e plano de um objetivo. */
export function GoalPlan({ goal }: { goal: SavingsGoalWithSummary }) {
  const t = useTranslations('GoalPlan')
  const client = useQueryClient()
  const planError = usePlanErrorToast()
  const [open, setOpen] = useState(false)
  const [months, setMonths] = useState(6)
  const [questions, setQuestions] = useState<GoalQuestion[]>([])
  const [answers, setAnswers] = useState<string[]>([])
  const [current, setCurrent] = useState(0)

  const start = useMutation({
    mutationFn: async () =>
      (await (await request(goal.id, { step: 'questions' })).json()) as {
        questions: GoalQuestion[]
      },
    onSuccess: (data) => {
      setQuestions(data.questions)
      setAnswers(data.questions.map(() => ''))
      setCurrent(0)
    },
    onError: (error) => planError(error, t('failed')),
  })
  const build = useMutation({
    mutationFn: (given: string[]) =>
      request(goal.id, {
        step: 'plan',
        months,
        answers: questions.flatMap(({ text }, index) =>
          given[index]?.trim()
            ? [{ question: text, answer: given[index].trim().slice(0, 300) }]
            : [],
        ),
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: goalsKey })
      toast.success(t('ready', { name: goal.name }))
      setQuestions([])
      setOpen(false)
    },
    // as respostas continuam ali para tentar de novo
    onError: (error) => planError(error, t('failed')),
  })

  const question = questions[current]
  const answer = answers[current] ?? ''
  const last = current === questions.length - 1
  const setAnswer = (value: string) =>
    setAnswers((all) =>
      all.map((old, index) => (index === current ? value : old)),
    )
  const next = () => {
    if (!last) return setCurrent(current + 1)
    if (!build.isPending) build.mutate(answers)
  }

  return (
    <>
      {goal.plan && <PlanView goal={goal} plan={goal.plan} />}
      {goal.isOwner && !goal.archived && !goal.isCompleted && (
        <Button
          variant="outline"
          className="h-auto min-h-11 w-full gap-2 whitespace-normal border-primary/50"
          disabled={build.isPending && !open}
          onClick={() => {
            if (!build.isPending && goal.monthsLeft) setMonths(goal.monthsLeft)
            setOpen(true)
          }}
        >
          {build.isPending ? (
            <Loader2 aria-hidden className="size-4 animate-spin" />
          ) : goal.plan ? (
            <RefreshCw aria-hidden className="size-4" />
          ) : (
            <Sparkles aria-hidden className="size-4 text-primary" />
          )}
          {t(build.isPending ? 'building' : goal.plan ? 'again' : 'open')}
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl"
          // um toque fora não pode apagar as respostas
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2 pr-6">
              <MonnyFace className="size-8 shrink-0" />
              {t('title')}
            </DialogTitle>
            <DialogDescription>
              {t('description', {
                name: goal.name,
                amount: formatMoney(goal.targetAmount, goal.currency),
              })}
            </DialogDescription>
          </DialogHeader>

          {build.isPending ? (
            <div
              role="status"
              className="flex flex-col items-center gap-3 py-8 text-center"
            >
              <Loader2
                aria-hidden
                className="size-8 animate-spin text-primary"
              />
              <p className="font-medium">{t('building')}</p>
              <p className="text-sm text-muted-foreground">{t('wait')}</p>
            </div>
          ) : question ? (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault()
                next()
              }}
            >
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  {t('progress', {
                    current: current + 1,
                    total: questions.length,
                  })}
                </p>
                <Progress
                  value={((current + 1) / questions.length) * 100}
                  className="h-1.5"
                />
              </div>
              <Answer
                key={current}
                question={question}
                value={answer}
                currency={goal.currency}
                onChange={setAnswer}
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11"
                  disabled={current === 0}
                  onClick={() => setCurrent(current - 1)}
                >
                  {t('back')}
                </Button>
                <Button type="submit" className="h-11 flex-1">
                  {t(last ? 'finish' : answer.trim() ? 'next' : 'skip')}
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <p className="text-sm font-medium">{t('howLong')}</p>
              <TimesField
                value={months}
                onChange={setMonths}
                label={t('howLong')}
                unit="months"
              />
              <Button
                className="h-11 w-full gap-2"
                disabled={start.isPending}
                onClick={() => start.mutate()}
              >
                {start.isPending && (
                  <Loader2 aria-hidden className="size-4 animate-spin" />
                )}
                {t(start.isPending ? 'thinking' : 'start')}
              </Button>
              <p className="text-xs text-muted-foreground">
                {t('cost', {
                  questions: featureCredits.goalQuestions,
                  plan: featureCredits.goalPlan,
                })}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

function Answer({
  question,
  value,
  currency,
  onChange,
}: {
  question: GoalQuestion
  value: string
  currency: string
  onChange: (value: string) => void
}) {
  const t = useTranslations('GoalPlan')
  // o que não é uma das opções foi escrito pela pessoa
  const written = question.options.includes(value) ? '' : value
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="mb-3 text-lg font-semibold leading-snug">
        {question.text}
      </legend>
      {question.options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(value === option ? '' : option)}
          className={cn(
            'block min-h-11 w-full rounded-xl border px-4 py-2 text-left text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            value === option && 'border-primary bg-primary/15',
          )}
        >
          {option}
        </button>
      ))}
      {question.kind === 'money' ? (
        <Input
          aria-label={question.text}
          inputMode="numeric"
          autoComplete="off"
          className="h-14 text-center text-2xl font-bold md:text-2xl"
          placeholder={formatMoney(0, currency)}
          value={value}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, '').slice(0, 11)
            onChange(
              Number(digits) ? formatMoney(Number(digits) / 100, currency) : '',
            )
          }}
        />
      ) : question.kind === 'choice' ? (
        <Input
          aria-label={t('other')}
          maxLength={300}
          className="h-11 text-base sm:text-sm"
          placeholder={t('other')}
          value={written}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <Textarea
          aria-label={question.text}
          maxLength={300}
          rows={3}
          className="text-base sm:text-sm"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </fieldset>
  )
}

/** Custos com opções, passos para marcar e dicas. */
function PlanView({
  goal,
  plan,
}: {
  goal: SavingsGoalWithSummary
  plan: SavedPlan
}) {
  const t = useTranslations('GoalPlan')
  const format = useFormatter()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const money = (value: number) => formatMoney(value, goal.currency)
  const { total, left } = planTotals(plan.items, goal.targetAmount)
  const check = useMutation({
    mutationFn: ({ step, done }: { step: number; done: boolean }) =>
      CheckPlanStep({ id: goal.id, step, done }),
    onError: () => toast.error(t('failed')),
    onSettled: () => client.invalidateQueries({ queryKey: goalsKey }),
  })
  const isDone = (step: number) =>
    check.isPending && check.variables.step === step
      ? check.variables.done
      : plan.done.includes(step)

  return (
    <div className="rounded-xl border text-sm">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Sparkles aria-hidden className="size-4 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          {t('heading')}
          <span className="block text-xs font-normal text-muted-foreground">
            {t('stepsDone', {
              done: plan.done.length,
              total: plan.steps.length,
            })}
          </span>
        </span>
        <ChevronDown
          aria-hidden
          className={cn('size-4 shrink-0 transition', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div className="space-y-4 border-t p-3">
          <p className="break-words">{plan.summary}</p>
          <ul className="space-y-3">
            {plan.items.map((item, index) => (
              <li key={index} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3 font-medium">
                  <span className="min-w-0 break-words">
                    <span aria-hidden>{item.icon}</span> {item.name}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {money(item.amount)}
                  </span>
                </div>
                {item.note && (
                  <p className="break-words text-xs text-muted-foreground">
                    {item.note}
                  </p>
                )}
                {item.options.length > 0 && (
                  <ul className="space-y-1.5 border-l-2 pl-3">
                    {item.options.map((option, position) => (
                      <li key={position} className="text-xs">
                        <div className="flex items-baseline justify-between gap-3">
                          {option.url ? (
                            <a
                              href={option.url}
                              target="_blank"
                              rel="noopener noreferrer nofollow"
                              className="min-w-0 break-words underline underline-offset-2"
                            >
                              {option.name}
                              <ExternalLink
                                aria-hidden
                                className="ml-1 inline size-3"
                              />
                            </a>
                          ) : (
                            <span className="min-w-0 break-words">
                              {option.name}
                            </span>
                          )}
                          {option.price !== null && (
                            <span className="shrink-0 tabular-nums">
                              {money(option.price)}
                            </span>
                          )}
                        </div>
                        {option.detail && (
                          <p className="break-words text-muted-foreground">
                            {option.detail}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <div className="space-y-1 border-t pt-3">
            <p className="flex justify-between gap-3 font-semibold">
              <span>{t('total')}</span>
              <span className="tabular-nums">{money(total)}</span>
            </p>
            <p
              className={cn(
                'text-xs',
                left < 0 ? 'text-rose-500' : 'text-muted-foreground',
              )}
            >
              {left < 0
                ? t('over', { amount: money(-left) })
                : t('left', { amount: money(left) })}
            </p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold">{t('steps')}</p>
            {plan.steps.map((step, index) => (
              <label key={index} className="flex min-h-11 items-start gap-3">
                <Checkbox
                  className="mt-0.5"
                  checked={isDone(index)}
                  disabled={!goal.isOwner || check.isPending}
                  onCheckedChange={(done) =>
                    check.mutate({ step: index, done: done === true })
                  }
                />
                <span className="min-w-0 break-words">
                  <span
                    className={cn(isDone(index) && 'line-through opacity-60')}
                  >
                    {step.title}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {t('month', { month: step.month })}
                    {step.detail && ` · ${step.detail}`}
                  </span>
                </span>
              </label>
            ))}
          </div>
          {plan.tips.length > 0 && (
            <ul className="space-y-2 rounded-lg bg-muted p-3 text-xs">
              {plan.tips.map((tip, index) => (
                <li key={index} className="flex gap-2">
                  <Lightbulb
                    aria-hidden
                    className="mt-0.5 size-3.5 shrink-0 text-amber-500"
                  />
                  <span className="min-w-0 break-words">{tip}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">
            {t(plan.searched ? 'searchedOn' : 'estimatedOn', {
              date: format.dateTime(new Date(plan.createdAt), {
                dateStyle: 'medium',
              }),
            })}
          </p>
        </div>
      )}
    </div>
  )
}
