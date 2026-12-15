import { redirect } from 'next/navigation'

import { currentUser } from '@clerk/nextjs/server'

import { prisma } from '@/lib/prisma'

export async function GET() {
  const user = await currentUser()

  if (!user) {
    redirect('/sign-in?redirect=accounts')
  }

  // VERIFICAR SE O USUARIO EXISTE NO BD
  const userDb = await prisma.user.findFirst({
    where: {
      clerkUserId: user.id,
    },
  })

  if (!userDb) {
    return Response.json([], { status: 404 })
  }

  const accounts = await getAccountsWithBalance(userDb.id)

  return Response.json(accounts)
}

export type GetAccountsResponseType = Awaited<
  ReturnType<typeof getAccountsWithBalance>
>

async function getAccountsWithBalance(userId: string) {
  const [accounts, totals] = await Promise.all([
    prisma.bankAccount.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    }),
    prisma.transaction.groupBy({
      by: ['accountId', 'type'],
      where: {
        userId,
        accountId: { not: null },
        // saldo atual: considera só o que já aconteceu
        date: { lte: new Date() },
      },
      _sum: { amount: true },
    }),
  ])

  return accounts.map((account) => {
    const income =
      totals.find((t) => t.accountId === account.id && t.type === 'income')
        ?._sum.amount || 0
    const expense =
      totals.find((t) => t.accountId === account.id && t.type === 'expanse')
        ?._sum.amount || 0

    return {
      ...account,
      income,
      expense,
      balance: account.initialBalance + income - expense,
    }
  })
}
