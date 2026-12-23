import 'server-only'
import type { Prisma } from '@prisma/client'
import { GetFormatterForCurrency } from '@/lib/helpers'
import { prisma } from '@/lib/prisma'
import { accountNameKey } from './drafts'
import {
  LIST_LIMIT,
  balanceReply,
  listReply,
  shiftDay,
  summaryReply,
  type Money,
  type Question,
} from './question'

/** Contas citadas na pergunta. O nome exato vence os parecidos. */
async function findAccounts(userId: string, cited: string | null) {
  const accounts = await prisma.bankAccount.findMany({
    where: { userId },
    select: {
      id: true,
      name: true,
      institution: true,
      type: true,
      currency: true,
      initialBalance: true,
    },
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
  })
  const key = accountNameKey(cited ?? '')
  if (!key) return accounts
  const exact = accounts.filter((account) => accountNameKey(account.name) === key)
  if (exact.length) return exact
  return accounts.filter((account) =>
    [account.name, account.institution ?? ''].some((value) => {
      const name = accountNameKey(value)
      return name && (name.includes(key) || key.includes(name))
    }),
  )
}

/** Responde com os lançamentos da própria pessoa. Só lê, nunca grava. */
export async function answerQuestion(
  userId: string,
  question: Question,
  { today, currency }: { today: string; currency: string },
) {
  const money: Money = (value, code = currency) =>
    GetFormatterForCurrency(code).format(value)

  const needsAccounts = question.kind === 'balance' || question.account
  const accounts = needsAccounts
    ? await findAccounts(userId, question.account)
    : []
  if (question.account && !accounts.length)
    return `Não encontrei a conta “${question.account}” no app. Confira o nome em Gerenciar.`

  if (question.kind === 'balance') {
    const totals = await prisma.transaction.groupBy({
      by: ['accountId', 'type'],
      where: {
        userId,
        isActive: true,
        accountId: { in: accounts.map(({ id }) => id) },
        // saldo atual, como na tela de contas: só o que já aconteceu
        date: { lte: new Date() },
      },
      _sum: { amount: true },
    })
    const sumOf = (accountId: string, type: string) =>
      totals.find((row) => row.accountId === accountId && row.type === type)
        ?._sum.amount ?? 0
    return balanceReply(
      accounts.map((account) => ({
        name: account.name,
        currency: account.currency,
        isCard: account.type === 'CREDIT_CARD',
        balance:
          account.initialBalance +
          sumOf(account.id, 'income') -
          sumOf(account.id, 'expanse'),
      })),
      money,
    )
  }

  const contains = (value: string) =>
    ({ contains: value, mode: 'insensitive' }) as const
  const where: Prisma.TransactionWhereInput = {
    userId,
    isActive: true,
    ...(question.direction !== 'both' && { type: question.direction }),
    // as datas são gravadas como dias do calendário em UTC
    date: {
      ...(question.from && { gte: new Date(`${question.from}T00:00:00Z`) }),
      lt: new Date(`${shiftDay(question.to, 1)}T00:00:00Z`),
    },
    ...(question.account && { accountId: { in: accounts.map(({ id }) => id) } }),
    ...(question.category && {
      category: { name: { equals: question.category, mode: 'insensitive' } },
    }),
    ...(question.search && {
      OR: [
        { description: contains(question.search) },
        { sourceRefLabel: contains(question.search) },
        { category: { name: contains(question.search) } },
      ],
    }),
  }
  const accountNames = accounts.map(({ name }) => name)

  if (question.kind === 'list') {
    const [rows, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        select: {
          type: true,
          description: true,
          amount: true,
          date: true,
          category: { select: { name: true } },
        },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        take: LIST_LIMIT,
      }),
      prisma.transaction.count({ where }),
    ])
    return listReply(
      question,
      today,
      rows.map((row) => ({
        type: row.type,
        description: row.description,
        category: row.category.name,
        amount: row.amount,
        date: row.date.toISOString().slice(0, 10),
      })),
      total,
      money,
      accountNames,
    )
  }

  const totals = await prisma.transaction.groupBy({
    by: ['type', 'categoryId'],
    where,
    _sum: { amount: true },
    _count: { _all: true },
  })
  const categories = await prisma.category.findMany({
    where: { userId, id: { in: totals.map((row) => row.categoryId) } },
    select: { id: true, name: true },
  })
  const names = new Map(categories.map(({ id, name }) => [id, name]))
  return summaryReply(
    question,
    today,
    totals.map((row) => ({
      type: row.type,
      name: names.get(row.categoryId) ?? 'Sem categoria',
      amount: row._sum.amount ?? 0,
      count: row._count._all,
    })),
    money,
    accountNames,
  )
}
