// lib/pluggy-sync.ts
import { prisma } from '@/lib/prisma'
import { pluggy } from '@/lib/pluggy'
import { Transaction } from 'pluggy-sdk'

async function getDefaultCategory(userId: string, type: 'income' | 'expanse') {
  const name = 'Importado'
  return prisma.category.upsert({
    where: { name_userId_type: { name, userId, type } },
    update: {},
    create: { name, userId, type, icon: '🏦' },
  })
}

export async function syncItem(userId: string, itemId: string) {
  const connection = await prisma.bankConnection.findUniqueOrThrow({
    where: { pluggyItemId: itemId },
  })

  const { results: accounts } = await pluggy.fetchAccounts(itemId)
  const incomeCat = await getDefaultCategory(userId, 'income')
  const expanseCat = await getDefaultCategory(userId, 'expanse')

  let imported = 0

  for (const acc of accounts) {
    const bankAccount = await prisma.bankAccount.upsert({
      where: { pluggyAccountId: acc.id },
      update: { balance: acc.balance, name: acc.name },
      create: {
        connectionId: connection.id,
        pluggyAccountId: acc.id,
        name: acc.name,
        type: acc.type,
        balance: acc.balance,
      },
    })

    const from = (connection.lastSyncAt ?? new Date(Date.now() - 90 * 86400000))
      .toISOString()
      .slice(0, 10)

    // Pagina manualmente com filtro de data
    const txs: Transaction[] = []
    let page = 1
    while (true) {
      const res = await pluggy.fetchTransactions(acc.id, { from, pageSize: 500, page })
      txs.push(...res.results)
      if (page >= res.totalPages) break
      page++
    }
    // Filtra o que já foi importado
    const existing = await prisma.transaction.findMany({
      where: { pluggyTransactionId: { in: txs.map((t) => t.id) } },
      select: { pluggyTransactionId: true },
    })
    const known = new Set(existing.map((e) => e.pluggyTransactionId))
    
    for (const t of txs.filter((t) => !known.has(t.id))) {
      const type = t.type === 'CREDIT' ? 'income' : 'expanse'
      const category = type === 'income' ? incomeCat : expanseCat
      const amount = Math.abs(t.amount)
      const date = new Date(t.date)

      await prisma.$transaction([
        prisma.transaction.create({
          data: {
            userId,
            amount,
            description: t.description,
            date,
            type,
            categoryId: category.id,
            categoryIcon: category.icon,
            sourceApp: 'pluggy',
            sourceRefId: t.id,
            sourceRefLabel: connection.connectorName,
            bankAccountId: bankAccount.id,
          },
        }),
        // Mantém os históricos do dashboard em dia
        prisma.monthHistory.upsert({
          where: {
            day_month_year_userId: {
              userId,
              day: date.getUTCDate(),
              month: date.getUTCMonth(),
              year: date.getUTCFullYear(),
            },
          },
          update: type === 'income' ? { income: { increment: amount } } : { expanse: { increment: amount } },
          create: {
            userId,
            day: date.getUTCDate(),
            month: date.getUTCMonth(),
            year: date.getUTCFullYear(),
            income: type === 'income' ? amount : 0,
            expanse: type === 'expanse' ? amount : 0,
          },
        }),
        prisma.yearHistory.upsert({
          where: {
            month_year_userId: {
              userId,
              month: date.getUTCMonth(),
              year: date.getUTCFullYear(),
            },
          },
          update: type === 'income' ? { income: { increment: amount } } : { expanse: { increment: amount } },
          create: {
            userId,
            month: date.getUTCMonth(),
            year: date.getUTCFullYear(),
            income: type === 'income' ? amount : 0,
            expanse: type === 'expanse' ? amount : 0,
          },
        }),
      ])
      imported++
    }
  }

  await prisma.bankConnection.update({
    where: { id: connection.id },
    data: { lastSyncAt: new Date() },
  })

  return imported
}