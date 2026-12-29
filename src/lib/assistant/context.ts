import 'server-only'
import { getTranslations } from 'next-intl/server'

import { UNCATEGORIZED } from '@/lib/constants'
import { analysisStart, analyzeSpending } from '@/lib/expense-analysis'
import { evaluateAssistants } from '@/lib/financial-assistants'
import { GetFormatterForCurrency } from '@/lib/helpers'
import { visibleGoals } from '@/lib/social'
import { prisma } from '@/lib/prisma'
import { formatDay, remainingAmount } from '@/lib/reminders'
import { summarizeGoal } from '@/lib/savings'
import { openPurchases } from '@/lib/services/purchase-agent'
import { wishSummary } from '@/lib/services/wish-list'
import { todayInBrazil } from '@/lib/whatsapp-assistant/understand'
import { recentTransactions } from './recent-transactions'

export async function buildAnalysis(userId: string) {
  const now = new Date()
  // lançamentos futuros (agendados) não entram no mês "até hoje"
  const endOfToday = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      23,
      59,
      59,
      999,
    ),
  )
  const [transactions, goals, settings] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        userId,
        isActive: true,
        date: { gte: analysisStart(now), lte: endOfToday },
      },
      select: {
        amount: true,
        type: true,
        date: true,
        createdAt: true,
        description: true,
        isRecurring: true,
        recurrenceInterval: true,
        category: { select: { name: true, icon: true } },
      },
    }),
    prisma.savingsGoal.findMany({
      where: { archived: false, ...visibleGoals(userId) },
      include: {
        deposits: { select: { amount: true, date: true } },
        _count: { select: { members: true } },
      },
    }),
    prisma.userSettings.findUnique({
      where: { userId },
      select: { currency: true },
    }),
  ])

  const currency = settings?.currency || 'BRL'
  const goalSummaries = goals.map((goal) => ({
    name: goal.name,
    icon: goal.icon,
    targetAmount: goal.targetAmount,
    targetDate: goal.targetDate,
    people: goal._count.members + 1,
    ...summarizeGoal(goal, goal.deposits),
  }))

  // só os objetivos na moeda atual entram na conta de quanto sobra por mês
  const sameCurrencyGoals = goalSummaries.filter(
    (_, index) => goals[index].currency === currency,
  )
  // em conjunto, a análise conta só a parte de uma pessoa no que falta
  .map((goal) => ({
    ...goal,
    monthlyNeeded: goal.monthlyNeeded && goal.monthlyNeeded / goal.people,
  }))
  const tCategory = await getTranslations('CategoryPicker')
  const named = transactions.map((transaction) =>
    transaction.category.name === UNCATEGORIZED
      ? {
          ...transaction,
          category: { ...transaction.category, name: tCategory('noCategory') },
        }
      : transaction,
  )
  const analysis = analyzeSpending(named, sameCurrencyGoals, {
    t: await getTranslations('SpendingTips'),
    now,
    formatter: GetFormatterForCurrency(currency),
  })

  // o dia de quem usa o app: à noite no Brasil, em UTC já é amanhã
  const today = todayInBrazil(now)
  const recent = recentTransactions(named, {
    start: analysisStart(now).toISOString().slice(0, 10),
    today,
  })

  return { analysis, goals: goalSummaries, currency, today, recent }
}

/**
 * O resumo que vai para a IA: totais por mês e por categoria, os lançamentos
 * recentes, objetivos do cofrinho e dicas já calculadas.
 */
export async function financialSummary(
  userId: string,
  assistantId: string | null,
) {
  const [summary, selected, reminders, purchases, wishes] = await Promise.all([
    buildAnalysis(userId),
    assistantId
      ? prisma.financialAssistant.findFirst({
          where: { id: assistantId, userId },
          include: { category: { select: { name: true } } },
        })
      : null,
    prisma.reminder.findMany({
      where: { userId, settledAt: null },
      orderBy: { dueDate: 'asc' },
      take: 30,
    }),
    openPurchases(userId),
    wishSummary(userId),
  ])
  const { analysis, goals, currency, today, recent } = summary
  const [status] = selected
    ? await evaluateAssistants(userId, [selected], currency)
    : []
  const fixedByCategory = new Map<string, number>()
  for (const { category, monthlyAmount } of analysis.recurring) {
    fixedByCategory.set(
      category,
      (fixedByCategory.get(category) ?? 0) + monthlyAmount,
    )
  }

  return {
    // o que a pessoa escolheu acompanhar; é o foco da conversa
    assistentePersonalizado: selected && {
      foco: selected.kind,
      categoria: selected.category?.name,
      estado: status?.message,
    },
    moeda: currency,
    hoje: today,
    lancamentosRecentes: recent,
    historicoSuficiente: analysis.hasSavingsHistory,
    mesesAnalisados: analysis.monthsAnalyzed,
    meses: analysis.months,
    mediaMensal: {
      depositos: analysis.avgIncome,
      retiradas: analysis.avgExpense,
      sobra: analysis.avgSurplus,
      taxaDePoupancaPct: analysis.savingsRate,
    },
    categorias: analysis.categories.slice(0, 15).map((c) => ({
      nome: c.name,
      mediaMensal: c.monthlyAverage,
      ultimoMes: c.lastMonth,
      mesAtual: c.currentMonth,
      participacaoPct: Math.round(c.share),
      variacaoPct: c.change === null ? null : Math.round(c.change),
    })),
    gastosFixosPorCategoria: Array.from(
      fixedByCategory,
      ([categoria, valor]) => ({
        categoria,
        valorMensal: Math.round(valor * 100) / 100,
      }),
    ),
    totalGastosFixos: analysis.recurringTotal,
    comprasPequenas: analysis.smallPurchases,
    cofrinho: goals.map((g) => ({
      objetivo: g.name,
      meta: g.targetAmount,
      guardado: g.saved,
      falta: g.remaining,
      prazo: g.targetDate ? g.targetDate.toISOString().slice(0, 10) : null,
      porMesNecessario: g.monthlyNeeded,
      // os valores acima são do grupo todo
      pessoasNoCofrinho: g.people,
    })),
    // cadastrados em Assistente; ainda não viraram lançamentos
    lembretes: reminders.map((reminder) => ({
      tipo: reminder.kind === 'receivable' ? 'a receber de' : 'conta a pagar',
      nome: reminder.title,
      falta: remainingAmount(reminder),
      moeda: reminder.currency,
      vencimento: formatDay(reminder.dueDate),
      repete: reminder.recurrence,
      avisosPausados: reminder.pausedAt !== null,
    })),
    // preparadas no chat, esperando a pessoa aprovar; ainda não são gastos
    comprasEmAberto: purchases,
    listaDeDesejos: wishes.desejos,
    produtosComprados: wishes.comprados,
    dicasCalculadas: analysis.tips.map((tip) => tip.title),
  }
}
