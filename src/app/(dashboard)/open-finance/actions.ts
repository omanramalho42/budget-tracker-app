'use server'

import { createHash } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { sessionUserId } from '@/lib/assistant/session'
import {
  logMalvoError,
  MALVO_PAGE,
  malvoClient,
  malvoConfig,
  malvoItemReady,
} from '@/lib/malvo'
import { prisma } from '@/lib/prisma'
import {
  openFinanceBilling,
  openFinanceCheckout,
  openFinancePortal,
} from '@/lib/open-finance-billing'
import { uncategorized } from '@/lib/uncategorized'
import { updateTransactionHistory } from '@/lib/update-transaction-history'

async function currentAccount() {
  const userId = await sessionUserId()
  if (!userId) redirect('/sign-in')
  return userId
}

export async function subscribeOpenFinance() {
  const userId = await currentAccount()
  let destination = MALVO_PAGE + '?result=billingError'
  try {
    if (malvoConfig()) destination = await openFinanceCheckout(userId)
  } catch (error) {
    logMalvoError(error)
  }
  redirect(destination)
}

export async function manageOpenFinance() {
  const userId = await currentAccount()
  let destination = MALVO_PAGE + '?result=billingError'
  try {
    const account = await prisma.billingAccount.findUnique({
      where: { userId },
    })
    if (account?.openFinanceCustomerId)
      destination = await openFinancePortal(account.openFinanceCustomerId)
  } catch (error) {
    logMalvoError(error)
  }
  redirect(destination)
}

export async function startMalvoConnection() {
  const userId = await currentAccount()
  const { active } = await openFinanceBilling(userId).catch(() => ({
    active: false,
  }))
  if (!active) redirect(MALVO_PAGE + '?result=subscriptionRequired')
  if (
    await prisma.malvoConnection.findFirst({
      where: { userId },
      select: { itemId: true },
    })
  )
    redirect(MALVO_PAGE + '?result=bankLimit')
  let destination = MALVO_PAGE + '?result=connectError'
  try {
    const api = await malvoClient()
    destination = await api.connect(userId)
  } catch (error) {
    logMalvoError(error)
  }
  redirect(destination)
}

export async function disconnectMalvo(form: FormData) {
  const userId = await currentAccount()
  const itemId = z.string().uuid().safeParse(form.get('item'))
  let result = 'disconnectError'
  if (itemId.success) {
    try {
      const where = { itemId: itemId.data, userId }
      if (await prisma.malvoConnection.findFirst({ where })) {
        const api = await malvoClient()
        await api.disconnect(itemId.data)
        await prisma.malvoConnection.deleteMany({ where })
        result = 'disconnected'
      }
    } catch (error) {
      logMalvoError(error)
    }
  }
  redirect(MALVO_PAGE + '?result=' + result)
}

const importInput = z.object({
  itemId: z.string().uuid(),
  accountId: z.string().uuid(),
  destinationId: z.union([z.string().uuid(), z.literal('linked')]),
  ids: z.array(z.string().uuid()).min(1).max(30),
})

export async function importMalvoTransactions(form: FormData) {
  const userId = await currentAccount()
  const { active } = await openFinanceBilling(userId).catch(() => ({
    active: false,
  }))
  if (!active) redirect(MALVO_PAGE + '?result=subscriptionRequired')
  const input = importInput.safeParse({
    itemId: form.get('item'),
    accountId: form.get('bankAccount'),
    destinationId: form.get('destination'),
    ids: form.getAll('transaction'),
  })
  if (!input.success) redirect(MALVO_PAGE + '?result=importError')
  const { itemId, accountId, destinationId, ids } = input.data
  const query = new URLSearchParams({
    item: itemId,
    account: accountId,
    result: 'importError',
  })

  try {
    const connection = await prisma.malvoConnection.findFirst({
      where: { itemId, userId },
    })
    if (!connection) throw new Error('Conexão indisponível')
    const api = await malvoClient()
    const item = await api.item(itemId)
    if (item.clientUserId !== userId || !malvoItemReady(item))
      throw new Error('Conexão indisponível')
    const source = (await api.accounts(itemId)).find(
      (row) => row.id === accountId,
    )
    if (!source) throw new Error('Conta indisponível')
    const transactions = await api.recentTransactions(
      accountId,
      source.currencyCode,
      ids,
    )
    const requested = new Set(ids)
    const selected = transactions.filter((row) => requested.has(row.id))
    if (selected.length !== requested.size) throw new Error('Extrato alterado')

    const count = await prisma.$transaction(async (tx) => {
      // Trava a conexão enquanto grava, para serializar com a remoção local.
      const active = await tx.$queryRaw<Array<{ itemId: string }>>`
        SELECT "itemId" FROM "MalvoConnection"
        WHERE "itemId" = ${itemId} AND "userId" = ${userId} FOR UPDATE
      `
      if (!active.length) throw new Error('Conexão indisponível')

      const alreadyImported = await tx.transaction.count({
        where: {
          userId,
          fingerprint: { in: selected.map(({ id }) => 'malvo:' + id) },
        },
      })
      if (alreadyImported === selected.length) return 0

      const type = source.subtype === 'SAVINGS_ACCOUNT' ? 'SAVINGS' : 'CHECKING'
      const hash = createHash('sha256')
        .update(JSON.stringify(['malvo', userId, accountId]))
        .digest('hex')
      const linkedId = [
        hash.slice(0, 8),
        hash.slice(8, 12),
        '8' + hash.slice(13, 16),
        '8' + hash.slice(17, 20),
        hash.slice(20, 32),
      ].join('-')
      const destination =
        destinationId === 'linked'
          ? await tx.bankAccount.upsert({
              where: { id: linkedId },
              update: {},
              create: {
                id: linkedId,
                userId,
                type,
                name: `${source.name.slice(0, 55)} · Open Finance (${linkedId.slice(0, 10)})`,
                institution: connection.institution,
                currency: source.currencyCode,
                provider: 'malvo',
                externalId: accountId,
              },
            })
          : await tx.bankAccount.findFirst({
              where: {
                id: destinationId,
                userId,
                currency: source.currencyCode,
                type,
              },
            })
      if (
        !destination ||
        destination.userId !== userId ||
        destination.currency !== source.currencyCode ||
        destination.type !== type ||
        (destinationId === 'linked' &&
          (destination.provider !== 'malvo' ||
            destination.externalId !== accountId))
      )
        throw new Error('Conta de destino indisponível')

      const entries = []
      const categories = new Map<string, { id: string; icon: string }>()
      for (const row of selected) {
        const type = row.type === 'CREDIT' ? 'income' : 'expanse'
        const category =
          categories.get(type) ?? (await uncategorized(userId, type, tx))
        categories.set(type, category)
        entries.push({
          userId,
          accountId: destination.id,
          amount: Math.abs(row.amount),
          date: new Date(row.date.slice(0, 10) + 'T00:00:00Z'),
          description: row.description.slice(0, 200),
          type,
          categoryId: category.id,
          categoryIcon: category.icon,
          sourceApp: 'malvo',
          fingerprint: 'malvo:' + row.id,
        })
      }
      const created = await tx.transaction.createManyAndReturn({
        data: entries,
        skipDuplicates: true,
      })
      await updateTransactionHistory(tx, userId, created, 1)
      return created.length
    })

    revalidatePath('/')
    revalidatePath('/transactions')
    query.set('result', 'imported')
    query.set('count', String(count))
  } catch (error) {
    logMalvoError(error)
  }
  redirect(MALVO_PAGE + '?' + query)
}
