'use server'

import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { currentUser } from '@clerk/nextjs/server'
import { z } from 'zod'

import { prisma } from '@/lib/prisma'
import { assistantInput, type AssistantInput } from '@/lib/financial-assistant-rules'
import { notifyBudgetAfterExpense } from '@/lib/budget-after-write'
import { buildAnalysis } from '@/lib/assistant/context'
import type { SpendingAnalysis } from '@/lib/expense-analysis'

async function getUserDb() {
  const t = await getTranslations('AssistantErrors')
  const user = await currentUser()
  if (!user) redirect('/sign-in')

  const userDb = await prisma.user.findFirst({
    where: { clerkUserId: user.id },
  })
  if (!userDb) throw new Error(t('userNotFound'))

  return userDb
}

export async function GetSpendingAnalysis() {
  const userDb = await getUserDb()
  const { analysis, currency } = await buildAnalysis(userDb.id)
  return { ...analysis, currency }
}

export type SpendingAnalysisResponse = SpendingAnalysis & { currency: string }

export async function SaveCustomAssistant(input: AssistantInput) {
  const t = await getTranslations('AssistantErrors')
  const { id, kind, categoryId, limitCents, ...configuration } = assistantInput.parse(input)
  const { id: userId } = await getUserDb()
  const category = kind === 'UPCOMING_RECURRING' ? null : categoryId
  if (category && !await prisma.category.findFirst({ where: { id: category, userId, type: 'expanse' }, select: { id: true } })) {
    throw new Error(t('categoryUnavailable'))
  }
  const settings = await prisma.userSettings.findUnique({ where: { userId }, select: { currency: true } })
  const data = {
    ...configuration,
    kind,
    categoryId: category,
    limitCents: kind === 'CATEGORY_BUDGET' ? limitCents : null,
    currency: settings?.currency || 'BRL',
  }
  let assistantId = id
  if (id) {
    const updated = await prisma.financialAssistant.updateMany({ where: { id, userId }, data })
    if (!updated.count) throw new Error(t('assistantUnavailable'))
  } else {
    const assistant = await prisma.financialAssistant.create({
      data: { ...data, userId },
      select: { id: true },
    })
    assistantId = assistant.id
  }
  if (assistantId && kind === 'CATEGORY_BUDGET' && configuration.enabled && category && limitCents) {
    await notifyBudgetAfterExpense(userId, {
      activation: { id: assistantId, categoryId: category, name: configuration.name, limitCents, threshold: configuration.threshold, currency: data.currency },
    })
  }
}

export async function SetCustomAssistantEnabled(id: string, enabled: boolean) {
  const t = await getTranslations('AssistantErrors')
  const { id: userId } = await getUserDb()
  const updated = await prisma.financialAssistant.updateMany({
    where: { id: z.string().uuid().parse(id), userId },
    data: { enabled: z.boolean().parse(enabled) },
  })
  if (!updated.count) throw new Error(t('assistantUnavailable'))
}

export async function DeleteCustomAssistant(id: string) {
  const { id: userId } = await getUserDb()
  await prisma.financialAssistant.deleteMany({ where: { id: z.string().uuid().parse(id), userId } })
}
