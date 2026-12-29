import 'server-only'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { findReceipts } from '@/lib/receipt-photo-store'
import {
  isReceiptPhoto,
  matchesReceipt,
  MAX_RECEIPTS,
  receiptPhotoAt,
} from '@/lib/receipt-photos'
import { accountNameKey } from './drafts'
import { formatDate, formatMoney } from './format'
import {
  LIST_LIMIT,
  balanceReply,
  listReply,
  productReply,
  shiftDay,
  summaryReply,
  type Money,
  type Question,
} from './question'
import type { Texts } from './texts'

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
  const exact = accounts.filter(
    (account) => accountNameKey(account.name) === key,
  )
  if (exact.length) return exact
  return accounts.filter((account) =>
    [account.name, account.institution ?? ''].some((value) => {
      const name = accountNameKey(value)
      return name && (name.includes(key) || key.includes(name))
    }),
  )
}

/** As fotos pedidas, com legenda, e o que dizer além delas. */
export async function answerReceipt(
  t: Texts,
  userId: string,
  question: Question,
  currency: string,
): Promise<{
  photos: { url: string; caption: string }[]
  note: string | null
}> {
  const accounts = question.account
    ? await findAccounts(userId, question.account)
    : []
  if (question.account && !accounts.length)
    return { photos: [], note: t.accountNotFound(question.account) }
  const { receipts, failed, more } = await findReceipts(
    userId,
    {
      // a nota do mercado pode estar sem categoria: o nome também vale na busca
      search: question.search ?? question.category,
      amount: question.receipt?.amount,
      from: question.from,
      to: question.to,
      ...(question.account && { accountIds: accounts.map(({ id }) => id) }),
    },
    question.receipt?.count ?? 1,
  )
  const note = failed
    ? t.receiptFailed
    : !receipts.length
      ? t.receiptNotFound
      : more
        ? t.moreReceipts(more)
        : null
  return {
    photos: receipts.map(({ kind, url, description, amount, date }) => ({
      url: receiptPhotoAt(url, 1600),
      caption: `${kind === 'invoice' ? `${t.kinds.invoice}\n` : '🧾 '}${description.slice(0, 180)}\n${t.amountOn(formatMoney(t, amount, currency), formatDate(t, date))}`,
    })),
    note,
  }
}

/**
 * Dados dos produtos comprados. Se for um só, a nota e o recibo vão junto, sem
 * precisar pedir de novo.
 */
export async function answerProduct(
  t: Texts,
  userId: string,
  question: Question,
  today: string,
) {
  const products = await prisma.wishItem.findMany({
    where: { userId, status: 'bought' },
    orderBy: [{ boughtAt: 'desc' }, { createdAt: 'desc' }],
    include: {
      proofs: { orderBy: [{ kind: 'asc' }, { createdAt: 'asc' }] },
      transaction: { select: { category: { select: { name: true } } } },
    },
  })
  const day = (date: Date | null) => date && date.toISOString().slice(0, 10)
  const matching = products
    .map((product) => ({
      ...product,
      boughtAt: day(product.boughtAt),
      warrantyUntil: day(product.warrantyUntil),
      proofs: product.proofs.filter(({ url }) => isReceiptPhoto(url)),
    }))
    .filter(
      (product) =>
        (!question.from || (product.boughtAt ?? '') >= question.from) &&
        matchesReceipt(
          {
            description: `${product.title} ${product.description ?? ''}`,
            sourceRefLabel: product.merchant,
            amount: product.price,
            category: product.transaction?.category ?? { name: '' },
            items: [],
          },
          { search: question.search ?? question.category },
        ),
    )
  return {
    body: productReply(
      t,
      today,
      matching.map((product) => ({
        ...product,
        photos: product.proofs.length,
      })),
      (value, currency) => formatMoney(t, value, currency),
    ),
    photos:
      matching.length === 1
        ? matching[0].proofs.slice(0, MAX_RECEIPTS).map(({ kind, url }) => ({
            url: receiptPhotoAt(url, 1600),
            caption: `${kind === 'invoice' ? t.kinds.invoice : '🧾'} ${matching[0].title.slice(0, 180)}`,
          }))
        : [],
  }
}

/** Responde com os lançamentos da própria pessoa. Só lê, nunca grava. */
export async function answerQuestion(
  t: Texts,
  userId: string,
  question: Question,
  { today, currency }: { today: string; currency: string },
) {
  const money: Money = (value, code = currency) => formatMoney(t, value, code)

  const needsAccounts = question.kind === 'balance' || question.account
  const accounts = needsAccounts
    ? await findAccounts(userId, question.account)
    : []
  if (question.account && !accounts.length)
    return t.accountNotFound(question.account)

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
      t,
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
    ...(question.account && {
      accountId: { in: accounts.map(({ id }) => id) },
    }),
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
      t,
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
    t,
    question,
    today,
    totals.map((row) => ({
      type: row.type,
      name: names.get(row.categoryId) ?? t.noCategory,
      amount: row._sum.amount ?? 0,
      count: row._count._all,
    })),
    money,
    accountNames,
  )
}
