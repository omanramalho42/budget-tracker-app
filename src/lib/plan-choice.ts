import {
  intervals,
  plans,
  type BillingInterval,
  type PaidPlan,
} from './plan-catalog'

export type PlanChoice = { plan: PaidPlan; months: BillingInterval }

/** Endereço de /planos com o plano escolhido na página pública. */
export const planChoicePath = ({ plan, months }: PlanChoice) =>
  `/planos?plano=${plan}&meses=${months}`

/** O endereço pode ter sido escrito por qualquer um: só vale o que existe. */
export function readPlanChoice(params: {
  plano?: string | string[]
  meses?: string | string[]
}): PlanChoice | null {
  const plan = (Object.keys(plans) as PaidPlan[]).find(
    (option) => option === params.plano,
  )
  const months = intervals.find((option) => String(option) === params.meses)
  return plan && months ? { plan, months } : null
}

/** Plano levado pelo endereço para onde a pessoa vai depois do cadastro. */
export function planChoiceFrom(destination: string) {
  const [path, query] = destination.split('?')
  if (path !== '/planos') return null
  return readPlanChoice(Object.fromEntries(new URLSearchParams(query)))
}
