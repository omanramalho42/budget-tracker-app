'use server'

import { getTranslations } from 'next-intl/server'
import { revalidatePath } from 'next/cache'
import { Prisma } from '@prisma/client'

import { isSubscriber } from '@/lib/billing-access'
import { answersSchema, diagnose, type Answers } from '@/lib/diagnosis'
import { ASSISTANT_PRESETS } from '@/lib/financial-assistant-rules'
import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'

const goalLook = {
  reserve: ['🛟', '#10b981'],
  debt: ['✂️', '#ef4444'],
  trip: ['✈️', '#3b82f6'],
  home: ['🏡', '#f59e0b'],
  control: ['🔎', '#8b5cf6'],
} as const
const leakIcon = {
  food: '🍔',
  shopping: '🛍️',
  subscriptions: '📺',
  outings: '🎉',
  rides: '🚗',
} as const

/**
 * Traz o quiz da página pública para a conta: guarda as respostas e cria a meta
 * e o teto de gastos. Só para assinantes. Importar de novo não muda nada.
 */
export async function ImportDiagnosis(
  form: Answers,
): Promise<'done' | 'plan' | 'failed'> {
  const parsed = answersSchema.safeParse(form)
  const userId = await getNotificationUserId()
  if (!parsed.success || !userId) return 'failed'
  if (!(await isSubscriber(userId))) return 'plan'

  const t = await getTranslations('Diagnosis')
  const answers = parsed.data
  const { goal, leak, currency } = answers
  const { target, cap, months } = diagnose(answers)
  const targetDate = new Date()
  targetDate.setUTCDate(1)
  targetDate.setUTCMonth(targetDate.getUTCMonth() + months)

  try {
    await prisma.$transaction(async (tx) => {
      // primeiro o diagnóstico: um segundo clique para aqui, sem criar nada em dobro
      await tx.diagnosis.create({ data: { userId, answers } })
      const [icon, color] = goalLook[goal]
      const savings = await tx.savingsGoal.create({
        data: {
          userId,
          icon,
          color,
          currency,
          targetDate,
          name: t(`goal_${goal}`),
          targetAmount: target,
        },
        select: { id: true },
      })
      let assistantId: string | undefined
      if (leak && cap > 0) {
        const name = t(`leak_${leak}`)
        const key = { name, userId, type: 'expanse' }
        const category = await tx.category.upsert({
          where: { name_userId_type: key },
          create: { ...key, icon: leakIcon[leak] },
          update: {},
          select: { id: true },
        })
        // quem já tem um teto nessa categoria continua com o seu
        const budget =
          (await tx.financialAssistant.findFirst({
            where: { userId, kind: 'CATEGORY_BUDGET', categoryId: category.id },
            select: { id: true },
          })) ??
          (await tx.financialAssistant.create({
            data: {
              userId,
              name,
              currency,
              kind: 'CATEGORY_BUDGET',
              categoryId: category.id,
              limitCents: Math.min(cap * 100, 1_000_000_000),
              threshold: ASSISTANT_PRESETS.CATEGORY_BUDGET.threshold,
            },
            select: { id: true },
          }))
        assistantId = budget.id
      }
      await tx.diagnosis.update({
        where: { userId },
        data: { goalId: savings.id, assistantId },
      })
    })
  } catch (error) {
    const repeated =
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002' &&
      (await prisma.diagnosis.findUnique({ where: { userId } }))
    if (!repeated) {
      console.error('Falha ao importar o diagnóstico', error)
      return 'failed'
    }
  }
  revalidatePath('/')
  revalidatePath('/diagnostico')
  return 'done'
}
