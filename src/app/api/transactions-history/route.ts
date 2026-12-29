import { redirect } from 'next/navigation'

import { currentUser } from '@clerk/nextjs/server'

import { prisma } from '@/lib/prisma'
import { OverviewQuerySchema } from '../../../schema/overview'
import { GetFormatterForCurrency } from '@/lib/helpers'
import { endOfDay, startOfDay } from 'date-fns'

export async function GET(request: Request) {
  const user = await currentUser()

  if (!user) {
    redirect('/sign-in')
  }

  // VERIFICAR SE O USUARIO EXISTE NO BD
  const userDb = await prisma.user.findFirst({
    where: {
      clerkUserId: user.id,
    },
  })

  if (userDb) {
    const { searchParams } = new URL(request.url)
    const from = searchParams.get('from')
    const to = searchParams.get('to')
  
    const queryParams = OverviewQuerySchema.safeParse({
      from,
      to,
    })
  
    if (!queryParams.success) {
      return Response.json(queryParams.error, {
        status: 400,
      })
    }
  
    const transaction = await getTransactionHistory(
      userDb.id,
      queryParams.data.from,
      queryParams.data.to,
      searchParams.get('accountId'),
    )
  
    return Response.json(transaction)
  }

}

export type GetTransactionHistoryResponseType = Awaited<
  ReturnType<typeof getTransactionHistory>
>

async function getTransactionHistory(
  userId: string,
  from: Date,
  to: Date,
  accountId: string | null,
) {
  const userSettings = await prisma.userSettings.findUnique({
    where: {
      userId,
    },
  })

  if (!userSettings) throw new Error('User settings not found')

  const formatter = GetFormatterForCurrency(userSettings.currency)

  const transactions = await prisma.transaction.findMany({
    where: {
      userId,
      ...(accountId && { accountId }),
      date: {
        gte: startOfDay(from),
        lte: endOfDay(to),
      },
    },
    // o que a pessoa acabou de lançar ou mudar vem antes
    orderBy: [{ updatedAt: 'desc' }, { date: 'desc' }, { id: 'asc' }],
    include: {
      category: true,
      account: {
        select: { id: true, name: true, color: true, institution: true },
      },
      items: {
        orderBy: { createdAt: 'asc' },
      },
    }
  })

  return transactions.map((transaction) => ({
    ...transaction,
    formattedAmount: formatter.format(transaction.amount),
  }))
}
