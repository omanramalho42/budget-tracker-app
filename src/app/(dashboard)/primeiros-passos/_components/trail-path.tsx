'use client'

import { Check, Clock, Lock } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'

import { Medal } from '@/components/achievements/medal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  groupOf,
  type StepState,
  type Trail,
  type TrailStep,
} from '@/lib/trail'
import { cn } from '@/lib/utils'

/** Tamanho da medalha e desvio de cada passo, em px: o caminho faz curvas. */
const MEDAL = 64
const BEND = [0, 28, 44, 28]
const CURVE = 36
const bendOf = (index: number) => BEND[index % BEND.length]

const STATUS = {
  done: { text: 'done', icon: Check },
  current: { text: 'now', icon: null },
  skipped: { text: 'skipped', icon: Clock },
  locked: { text: 'locked', icon: Lock },
  closed: { text: 'deluxe', icon: Lock },
  soon: { text: 'soon', icon: Clock },
} as const satisfies Record<StepState, object>

/** O caminho inteiro, etapa por etapa. */
export function TrailPath({
  trail,
  active,
  onPick,
}: {
  trail: Trail
  /** passo aberto no cartão ao lado */
  active: TrailStep | null
  onPick: (step: TrailStep) => void
}) {
  const t = useTranslations('Trail')
  return (
    <div className="space-y-4">
      {trail.stages.map(({ id, deluxe, steps }) => {
        const closed = steps.some(({ state }) => state === 'closed')
        return (
          <section key={id} className="rounded-3xl border bg-card p-5 sm:p-6">
            <h2 className="flex flex-wrap items-center gap-2 text-lg font-bold">
              {t(`stage_${id}`)}
              {deluxe && (
                <Badge className="bg-violet-600 text-white hover:bg-violet-600">
                  {t('deluxe')}
                </Badge>
              )}
            </h2>
            {closed && (
              <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <p className="min-w-0 flex-1 basis-60">{t('deluxeText')}</p>
                <Button size="sm" variant="outline" asChild>
                  <Link href="/planos">{t('seePlans')}</Link>
                </Button>
              </div>
            )}
            <ol className="mt-4">
              {steps.map(({ key, state }, index) => (
                <li key={key}>
                  {index > 0 && (
                    <Curve
                      from={bendOf(index - 1)}
                      to={bendOf(index)}
                      walked={steps[index - 1].state === 'done'}
                    />
                  )}
                  <Step
                    step={key}
                    state={state}
                    active={key === active}
                    bend={bendOf(index)}
                    onPick={onPick}
                  />
                </li>
              ))}
            </ol>
          </section>
        )
      })}
    </div>
  )
}

function Step({
  step,
  state,
  active,
  bend,
  onPick,
}: {
  step: TrailStep
  state: StepState
  active: boolean
  bend: number
  onPick: (step: TrailStep) => void
}) {
  const t = useTranslations('Trail')
  const group = groupOf(step)
  const { text, icon: Icon } = STATUS[state]
  const lit = state === 'done' || active
  return (
    <div
      aria-current={active ? 'step' : undefined}
      className="flex items-center gap-4"
      style={{ paddingLeft: bend }}
    >
      <span className="relative shrink-0">
        {active && (
          <span
            aria-hidden
            className="absolute -inset-1.5 rounded-full bg-violet-500/40 motion-safe:animate-pulse"
          />
        )}
        <Medal group={group} locked={!lit} className="relative size-16" />
        {state === 'done' && (
          <span className="absolute -bottom-0.5 -right-0.5 grid size-6 place-items-center rounded-full border-2 border-card bg-emerald-600 text-white">
            <Check aria-hidden className="size-3.5" strokeWidth={3} />
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('font-bold leading-tight', !lit && 'font-semibold')}>
          {t(group)}
        </p>
        <p
          className={cn(
            'mt-1 flex items-center gap-1.5 text-sm text-muted-foreground',
            state === 'done' && 'text-emerald-700 dark:text-emerald-400',
            active && 'font-semibold text-violet-700 dark:text-violet-300',
          )}
        >
          {Icon && !active && (
            <Icon aria-hidden className="size-3.5 shrink-0" />
          )}
          {t(active ? 'now' : text)}
        </p>
        {(state === 'skipped' || state === 'current') && !active && (
          <Button
            variant="link"
            className="h-11 p-0"
            onClick={() => onPick(step)}
          >
            {t('doNow')}
          </Button>
        )}
      </div>
    </div>
  )
}

/** Trecho entre dois passos: cheio depois de andado, tracejado antes. */
function Curve({
  from,
  to,
  walked,
}: {
  from: number
  to: number
  walked: boolean
}) {
  const start = from + MEDAL / 2
  const end = to + MEDAL / 2
  return (
    <svg
      aria-hidden
      width={MEDAL + Math.max(...BEND)}
      height={CURVE}
      className={walked ? 'text-emerald-500' : 'text-muted-foreground/50'}
    >
      <path
        d={`M${start} 0C${start} ${CURVE / 2} ${end} ${CURVE / 2} ${end} ${CURVE}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={walked ? undefined : '1 11'}
      />
    </svg>
  )
}
