import { getLocale } from 'next-intl/server'

import { sessionUserId } from '@/lib/assistant/session'
import {
  PlanAccessError,
  refundCredits,
  spendCredits,
  type Charge,
} from '@/lib/billing-access'
import { PlanRequestSchema } from '@/lib/goal-plan'
import { featureCredits } from '@/lib/plan-catalog'
import { prisma } from '@/lib/prisma'
import { summarizeGoal } from '@/lib/savings'
import { goalPlan, goalQuestions } from '@/lib/services/goal-planner'
import { lastInstallmentDay } from '@/lib/installments'
import { todayInBrazil } from '@/lib/whatsapp-assistant/understand'
import { GoalIdSchema } from '@/schema/savings'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

/**
 * Perguntas e plano de um objetivo. É uma rota, e não uma server action, porque
 * demora: as actions rodam em fila e travariam os outros botões.
 */
export async function POST(
  request: Request,
  { params }: { params: { id: string } },
) {
  const userId = await sessionUserId()
  if (!userId) return new Response(null, { status: 401 })
  const id = GoalIdSchema.safeParse(params)
  const body = PlanRequestSchema.safeParse(
    await request.json().catch(() => null),
  )
  if (!id.success || !body.success) return new Response(null, { status: 400 })
  const where = { id: id.data.id, userId, archived: false }
  const goal = await prisma.savingsGoal.findFirst({
    where,
    include: { deposits: { select: { amount: true, date: true } } },
  })
  if (!goal) return new Response(null, { status: 404 })

  let charge: Charge | undefined
  try {
    const asking = body.data.step === 'questions'
    charge = await spendCredits(
      userId,
      asking ? featureCredits.goalQuestions : featureCredits.goalPlan,
    )
    const today = todayInBrazil()
    const context = {
      userId,
      language: await getLocale(),
      today,
      goal: {
        name: goal.name,
        target: goal.targetAmount,
        saved: summarizeGoal(goal, goal.deposits).saved,
        currency: goal.currency,
      },
    }
    if (body.data.step === 'questions')
      return Response.json({ questions: await goalQuestions(context) })

    const plan = await goalPlan(context, body.data)
    const { count } = await prisma.savingsGoal.updateMany({
      where,
      data: {
        plan,
        // meio-dia: em nenhum fuso daqui o prazo cai no dia anterior
        targetDate: new Date(
          `${lastInstallmentDay(body.data.months, today)}T12:00:00Z`,
        ),
      },
    })
    if (!count) throw new Error('Objetivo removido durante o plano')
    return new Response(null, { status: 204 })
  } catch (error) {
    if (error instanceof PlanAccessError)
      return Response.json({ digest: error.digest }, { status: 402 })
    await refundCredits(charge)
    console.error('Falha ao planejar o objetivo', error)
    return new Response(null, { status: 502 })
  }
}
