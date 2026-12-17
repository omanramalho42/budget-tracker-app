import { differenceInCalendarMonths, startOfDay } from 'date-fns'

type GoalLike = { targetAmount: number; targetDate: Date | null }
type DepositLike = { amount: number; date: Date }

// Resumo de um objetivo do cofrinho: quanto já foi guardado e quanto falta
// guardar por mês para chegar na data limite.
export function summarizeGoal(goal: GoalLike, deposits: DepositLike[]) {
  const saved = round(deposits.reduce((sum, d) => sum + d.amount, 0))
  const remaining = Math.max(0, round(goal.targetAmount - saved))
  const progress =
    goal.targetAmount > 0 ? Math.min(100, (saved / goal.targetAmount) * 100) : 0

  let monthsLeft: number | null = null
  let monthlyNeeded: number | null = null
  if (goal.targetDate) {
    const today = startOfDay(new Date())
    // conta o mês atual: faltando 0 meses ainda dá para guardar neste mês
    monthsLeft = Math.max(
      0,
      differenceInCalendarMonths(goal.targetDate, today) + 1,
    )
    monthlyNeeded =
      remaining === 0 ? 0 : round(remaining / Math.max(1, monthsLeft))
  }

  const isOverdue =
    !!goal.targetDate &&
    remaining > 0 &&
    goal.targetDate < startOfDay(new Date())

  return {
    saved,
    remaining,
    progress,
    monthsLeft,
    monthlyNeeded,
    isCompleted: remaining === 0,
    isOverdue,
  }
}

function round(value: number) {
  return Math.round(value * 100) / 100
}
