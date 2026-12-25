import {
  ACHIEVEMENTS,
  type AchievementGroup,
  type AchievementKey,
} from '@/lib/achievements'
import type { AchievementsData } from '@/lib/achievements-data'

/**
 * Trilha de primeiros passos, na ordem em que os passos abrem. Cada passo é uma
 * conquista: fazer o passo é desbloqueá-la.
 */
export const TRAIL = [
  { id: 'numbers', deluxe: false, steps: ['records_1', 'flows_2', 'scans_1'] },
  {
    id: 'plan',
    deluxe: false,
    steps: ['limits_1', 'deposits_1', 'searches_1'],
  },
  { id: 'monny', deluxe: false, steps: ['chats_1', 'alerts_1'] },
  { id: 'reminders', deluxe: true, steps: ['bills_1', 'loans_1', 'calls_1'] },
] as const satisfies readonly {
  id: string
  deluxe: boolean
  steps: readonly AchievementKey[]
}[]

export type TrailStep = (typeof TRAIL)[number]['steps'][number]

const steps = (deluxe: boolean): TrailStep[] =>
  TRAIL.filter((stage) => stage.deluxe === deluxe).flatMap(
    (stage): readonly TrailStep[] => stage.steps,
  )
/** Os passos de todos os planos: com eles, a trilha está completa. */
const MAIN_STEPS = steps(false)
const DELUXE_STEPS = steps(true)
export const TRAIL_STEPS = [...MAIN_STEPS, ...DELUXE_STEPS]

export const mainStepsDone = (unlocked: string[]) =>
  MAIN_STEPS.filter((step) => unlocked.includes(step)).length

export type StepGroup = Extract<
  AchievementGroup,
  TrailStep extends `${infer Group}_${number}` ? Group : never
>
export const groupOf = (step: TrailStep) =>
  ACHIEVEMENTS.find(({ key }) => key === step)!.group as StepGroup

// As escolhas ficam junto do progresso dos guias, em `UserSettings.tourProgress`
const PREFIX = 'trail:'
export const TRAIL_CHOICES = ['hidden', ...TRAIL_STEPS] as const
export type TrailChoice = (typeof TRAIL_CHOICES)[number]
export const choiceKey = (choice: TrailChoice) => `${PREFIX}${choice}`

/** Passos deixados para depois e se o cartão do painel foi fechado. */
export function trailChoices(progress: unknown) {
  const saved = new Set(
    progress && typeof progress === 'object' ? Object.keys(progress) : [],
  )
  return {
    hidden: saved.has(choiceKey('hidden')),
    skipped: TRAIL_STEPS.filter((step) => saved.has(choiceKey(step))),
  }
}

/**
 * `closed`: o plano não inclui. `soon`: a ligação ainda não foi liberada. Os
 * dois ficam fora da conta de passos.
 */
export type StepState =
  | 'done'
  | 'current'
  | 'skipped'
  | 'locked'
  | 'closed'
  | 'soon'

export function buildTrail({
  unlocked,
  skipped,
  deluxe,
  calls,
}: {
  unlocked: string[]
  skipped: TrailStep[]
  /** a pessoa usa "A pagar" e "Me devem" */
  deluxe: boolean
  /** a ligação para quem deve já está no ar */
  calls: boolean
}) {
  const isDone = (step: TrailStep) => unlocked.includes(step)
  const open = [
    ...MAIN_STEPS,
    ...(deluxe ? DELUXE_STEPS : []).filter(
      (step) => step !== 'calls_1' || calls || isDone(step),
    ),
  ]
  const missing = open.filter((step) => !isDone(step))
  // o que ficou para depois volta quando não há mais nada na frente
  const current =
    missing.find((step) => !skipped.includes(step)) ?? missing[0] ?? null
  const stateOf = (step: TrailStep): StepState => {
    if (isDone(step)) return 'done'
    if (step === current) return 'current'
    if (!open.includes(step)) return deluxe ? 'soon' : 'closed'
    return skipped.includes(step) ? 'skipped' : 'locked'
  }
  return {
    current,
    done: open.length - missing.length,
    total: open.length,
    stages: TRAIL.map(({ id, deluxe: paid, steps }) => ({
      id,
      deluxe: paid,
      steps: steps.map((key) => ({ key, state: stateOf(key) })),
    })),
  }
}
export type Trail = ReturnType<typeof buildTrail>

/** Se a comemoração deve levar ao próximo passo, e não à lista de conquistas. */
export function continuesTrail({
  achievements,
  celebrate,
  trail,
}: Pick<AchievementsData, 'achievements' | 'celebrate' | 'trail'>) {
  const fresh = (steps: TrailStep[]) =>
    steps.some((step) => celebrate.achievements.includes(step))
  if (trail.hidden) return false
  const complete = achievements.some(
    ({ key, unlocked }) => key === 'trail_8' && unlocked,
  )
  // no Deluxe, a ligação é o último passo
  return complete ? fresh(['bills_1', 'loans_1']) : fresh(TRAIL_STEPS)
}
