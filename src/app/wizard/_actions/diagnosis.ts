'use server'

import { auth } from '@clerk/nextjs/server'
import OpenAI from 'openai'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { recordAiUsage } from '@/lib/ai-usage'

const answersSchema = z.object({
  income: z.enum(['regular', 'variable', 'none']),
  monthlyIncome: z.coerce.number().min(0).max(1_000_000).nullable(),
  fixedExpenses: z.string().trim().min(1).max(1000),
  monthlyExpenses: z.coerce.number().min(0).max(1_000_000).nullable(),
  cardUse: z.enum(['yes', 'no', 'unsure']),
  debts: z.enum(['yes', 'no', 'unsure']),
  priority: z.enum(['reserve', 'debt', 'goal', 'organize']),
  goal: z.string().trim().max(300),
  goalAmount: z.coerce.number().positive().max(1_000_000).nullable(),
})

export type DiagnosisAnswers = z.infer<typeof answersSchema>

export async function runDiagnosis(input: DiagnosisAnswers) {
  const answers = answersSchema.parse(input)
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) throw new Error('Faça login novamente.')
  const user = await prisma.user.findUnique({ where: { clerkUserId }, select: { id: true } })
  if (!user) throw new Error('Usuário não encontrado.')
  if (!process.env.OPENAI_API_KEY) throw new Error('O diagnóstico está indisponível neste ambiente.')

  // A reserva é atômica para impedir duas análises simultâneas com o mesmo crédito.
  const reserved = await prisma.userSettings.updateMany({
    where: { userId: user.id, diagnosisCredits: { gt: 0 } },
    data: { diagnosisCredits: { decrement: 1 } },
  })
  if (!reserved.count) throw new Error('Seus três diagnósticos já foram usados.')

  try {
    const response = await new OpenAI({ apiKey: process.env.OPENAI_API_KEY }).chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.3,
      max_tokens: 550,
      messages: [
        { role: 'system', content: 'Você é um assistente de diagnóstico financeiro inicial. Responda em português do Brasil em até 180 palavras. Explique a situação atual, proponha dois passos de organização e, se houver valor de objetivo, sugira uma meta mensal. Use somente as respostas fornecidas. Não invente renda, despesas, dívidas nem prazos. Não recomende produtos financeiros.' },
        { role: 'user', content: JSON.stringify(answers) },
      ],
    })
    const summary = response.choices[0]?.message?.content?.trim()
    if (!summary) throw new Error('A análise não retornou um resultado.')
    await prisma.financialDiagnosis.create({
      data: { userId: user.id, answers, summary },
    })
    await recordAiUsage(user.id, 'assistant', 'gpt-4o-mini', response.usage)
    const settings = await prisma.userSettings.findUniqueOrThrow({ where: { userId: user.id } })
    return { summary, remaining: settings.diagnosisCredits }
  } catch {
    await prisma.userSettings.update({
      where: { userId: user.id },
      data: { diagnosisCredits: { increment: 1 } },
    })
    throw new Error('Não foi possível concluir o diagnóstico. O crédito foi devolvido.')
  }
}
