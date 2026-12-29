import { currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { OverviewQuerySchema } from '@/schema/overview'
import { prisma } from '@/lib/prisma'
import { formatDay } from '@/lib/reminders'
import { todayInBrazil } from '@/lib/whatsapp-assistant/understand'
import { endOfDay, startOfDay } from 'date-fns'

export async function GET(request: Request) {
  const user = await currentUser()

  if (!user) {
    redirect('/sign-in?redirect=stats-balance')
  }

  // VERIFICAR SE O USUARIO EXISTE NO BD
  const userDb = await prisma.user.findFirst({
    where: {
      clerkUserId: user.id,
    },
  })

  if(userDb) {
    const { searchParams } = new URL(request.url)
    const from = searchParams.get('from')
    const to = searchParams.get('to')
    // filtro opcional por conta bancária
    const accountId = searchParams.get('accountId') || undefined
  
    const queryParams = OverviewQuerySchema.safeParse({
      from,
      to,
    })
  
    if (!queryParams.success) {
      return Response.json(queryParams.error.message, {
        status: 400,
      })
    }
  
    const stats = await getBalanceStats(
      userDb.id,
      queryParams.data.from,
      queryParams.data.to,
      accountId,
    )
  
    return Response.json(stats)
  }
}


export type GetBalanceStatsResponseType = Awaited<
  ReturnType<typeof getBalanceStats>
>

/**
 * O dinheiro que a conta já tinha ao ser cadastrada é o primeiro depósito dela.
 * Cartão não tem saldo, e outra moeda não entra na soma de todas as contas.
 */
async function openingBalance(
  userId: string,
  from: Date,
  to: Date,
  accountId?: string,
) {
  const settings = accountId
    ? null
    : await prisma.userSettings.findUnique({
        where: { userId },
        select: { currency: true },
      })
  const accounts = await prisma.bankAccount.findMany({
    where: {
      userId,
      type: { not: 'CREDIT_CARD' },
      initialBalance: { not: 0 },
      ...(accountId ? { id: accountId } : { currency: settings?.currency }),
    },
    select: { createdAt: true, initialBalance: true },
  })
  const [first, last] = [formatDay(from), formatDay(to)]
  return accounts.reduce((sum, account) => {
    const day = todayInBrazil(account.createdAt)
    return day >= first && day <= last ? sum + account.initialBalance : sum
  }, 0)
}

async function getBalanceStats(
  userId: string,
  from: Date,
  to: Date,
  accountId?: string,
) {
  const totals = await prisma.transaction.groupBy({
    by: ['type'],
    where: {
      isActive: true,
      userId,
      ...(accountId && { accountId }),
      date: {
        gte: startOfDay(from),
        lte: endOfDay(to),
      },
    },
    _sum: {
      amount: true,
    },
  })

  const opening = await openingBalance(userId, from, to, accountId)

  return {
    expense:
      (totals.find((t) => t.type === 'expanse')?._sum.amount || 0) +
      Math.max(0, -opening),
    income:
      (totals.find((t) => t.type === 'income')?._sum.amount || 0) +
      Math.max(0, opening),
    /** Saldo das contas cadastradas no período, já somado acima. */
    opening,
  }
}
