import { currentUser } from '@clerk/nextjs/server'

import { isSubscriber } from '@/lib/billing-access'
import { limitUsage } from '@/lib/credit-card'
import { prisma } from '@/lib/prisma'
import { syncCurrentUser } from '@/lib/sync-user'

export async function GET() {
  const user = await currentUser()

  if (!user) {
    return Response.json({ error: 'Não autenticado' }, { status: 401 })
  }

  // VERIFICAR SE O USUARIO EXISTE NO BD
  const userDb = await prisma.user.findUnique({
    where: {
      clerkUserId: user.id,
    },
  })

  const profile = userDb ?? await syncCurrentUser(user)
  if (!profile) return Response.json({ error: 'Perfil indisponível' }, { status: 503 })

  const accounts = await getAccountsWithBalance(profile.id)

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
        isActive: true,
        userId,
        accountId: { not: null },
        // saldo atual: considera só o que já aconteceu
        date: { lte: new Date() },
      },
      _sum: { amount: true },
    }),
  ])

  // sem assinatura o visual escolhido fica guardado, mas o cartão volta ao clássico
  const showStyles =
    accounts.some((account) => account.cardStyle) &&
    (await isSubscriber(userId))

  return accounts.map((account) => {
    const income =
      totals.find((t) => t.accountId === account.id && t.type === 'income')
        ?._sum.amount || 0
    const expense =
      totals.find((t) => t.accountId === account.id && t.type === 'expanse')
        ?._sum.amount || 0

    const balance = account.initialBalance + income - expense

    return {
      ...account,
      cardStyle: showStyles ? account.cardStyle : null,
      income,
      expense,
      balance,
      // crédito disponível: limite menos o que está sendo usado (saldo
      // negativo = fatura em aberto / cheque especial usado). Passou do
      // limite, fica negativo
      availableCredit:
        account.creditLimit !== null
          ? limitUsage(balance, account.creditLimit).left
          : null,
    }
  })
}
