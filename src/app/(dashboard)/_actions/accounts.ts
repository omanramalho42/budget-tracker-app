'use server'

import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { currentUser } from '@clerk/nextjs/server'

import { isSubscriber, PlanAccessError } from '@/lib/billing-access'
import { prisma } from '@/lib/prisma'

import {
  AccountSchema,
  type AccountSchemaType,
  CreateBankAccountSchema,
  CreateBankAccountSchemaType,
  DeleteBankAccountSchema,
  DeleteBankAccountSchemaType,
  BANK_INSTITUTIONS,
  CARD_COLORS,
  CardStyleSchema,
  CardStyleSchemaType,
} from '@/schema/account'

async function getUserDb() {
  const user = await currentUser()
  if (!user) {
    redirect('/sign-in')
  }

  // VERIFICAR SE O USUARIO EXISTE NO BD
  const userDb = await prisma.user.findFirst({
    where: { clerkUserId: user.id },
  })

  if (!userDb) throw new Error('User not found')

  return userDb
}

export async function CreateBankAccount(form: CreateBankAccountSchemaType) {
  const t = await getTranslations('AccountErrors')
  const parsedBody = CreateBankAccountSchema.safeParse(form)
  if (!parsedBody.success) throw new Error(parsedBody.error.message)

  const userDb = await getUserDb()

  const {
    name,
    institution,
    type,
    initialBalance,
    creditLimit,
    color,
    isDefault,
    currency,
  } = parsedBody.data

  const existing = await prisma.bankAccount.findUnique({
    where: { userId_name: { userId: userDb.id, name } },
  })
  if (existing) throw new Error(t('theresAlreadyAnAccountWithThat'))

  const [accountsCount, settings] = await Promise.all([
    prisma.bankAccount.count({ where: { userId: userDb.id } }),
    prisma.userSettings.findUnique({
      where: { userId: userDb.id },
      select: { currency: true },
    }),
  ])

  // A primeira conta criada vira a padrão automaticamente
  const shouldBeDefault = isDefault || accountsCount === 0

  const institutionColor = BANK_INSTITUTIONS.find(
    (i) => i.name === institution,
  )?.color

  return await prisma.$transaction(async (tx) => {
    if (shouldBeDefault) {
      await tx.bankAccount.updateMany({
        where: { userId: userDb.id },
        data: { isDefault: false },
      })
    }

    return tx.bankAccount.create({
      data: {
        userId: userDb.id,
        name,
        institution: institution || null,
        type,
        initialBalance,
        creditLimit: creditLimit || null,
        // sem moeda informada, a conta usa a moeda escolhida no /wizard
        currency: currency || settings?.currency || 'BRL',
        color: color || institutionColor || '#8b5cf6',
        isDefault: shouldBeDefault,
      },
    })
  })
}

export async function SetDefaultBankAccount(form: DeleteBankAccountSchemaType) {
  const t = await getTranslations('AccountErrors')
  const parsedBody = DeleteBankAccountSchema.safeParse(form)
  if (!parsedBody.success) throw new Error(parsedBody.error.message)

  const userDb = await getUserDb()

  const account = await prisma.bankAccount.findFirst({
    where: { id: parsedBody.data.id, userId: userDb.id },
  })
  if (!account) throw new Error(t('accountNotFound'))

  return await prisma.$transaction([
    prisma.bankAccount.updateMany({
      where: { userId: userDb.id },
      data: { isDefault: false },
    }),
    prisma.bankAccount.update({
      where: { id: account.id },
      data: { isDefault: true },
    }),
  ])
}

export async function DeleteBankAccount(form: DeleteBankAccountSchemaType) {
  const t = await getTranslations('AccountErrors')
  const parsedBody = DeleteBankAccountSchema.safeParse(form)
  if (!parsedBody.success) throw new Error(parsedBody.error.message)

  const userDb = await getUserDb()

  const account = await prisma.bankAccount.findFirst({
    where: { id: parsedBody.data.id, userId: userDb.id },
  })
  if (!account) throw new Error(t('accountNotFound'))

  // As transações não são apagadas: ficam sem conta (onDelete: SetNull)
  return await prisma.bankAccount.delete({
    where: { id: account.id },
  })
}

/** Cadastra ou edita um cartão, uma conta com Pix, dinheiro ou investimento. */
export async function SaveAccount(form: AccountSchemaType) {
  const t = await getTranslations('AccountErrors')
  const parsedBody = AccountSchema.safeParse(form)
  if (!parsedBody.success) throw new Error(parsedBody.error.message)

  const userDb = await getUserDb()
  const { id, name, type, balance, color, isDefault, ...card } = parsedBody.data
  const isCard = type === 'CREDIT_CARD'

  const [saved, sameName] = await Promise.all([
    id
      ? prisma.bankAccount.findFirst({ where: { id, userId: userDb.id } })
      : null,
    prisma.bankAccount.findUnique({
      where: { userId_name: { userId: userDb.id, name } },
    }),
  ])
  if (id && !saved) throw new Error(t('accountNotFound'))
  if (sameName && sameName.id !== id)
    throw new Error(t('theresAlreadyAnAccountWithThat'))

  return await prisma.$transaction(async (tx) => {
    // o saldo informado é o de hoje: o inicial é ele sem o que já foi lançado
    let initialBalance: number | undefined
    if (!isCard && typeof balance === 'number') {
      const totals = saved
        ? await tx.transaction.groupBy({
            by: ['type'],
            where: {
              accountId: saved.id,
              userId: userDb.id,
              isActive: true,
              date: { lte: new Date() },
            },
            _sum: { amount: true },
          })
        : []
      const moved = totals.reduce(
        (sum, total) =>
          sum + (total.type === 'income' ? 1 : -1) * (total._sum.amount ?? 0),
        0,
      )
      initialBalance = Math.round((balance - moved) * 100) / 100
    }
    const data = {
      name,
      type,
      ...(isCard
        ? {
            creditLimit: card.creditLimit,
            closingDay: card.closingDay,
            dueDay: card.dueDay,
          }
        : {
            closingDay: null,
            dueDay: null,
            // o limite era do cartão; em conta, pode ser o cheque especial
            ...(saved?.type === 'CREDIT_CARD' && { creditLimit: null }),
          }),
      ...(initialBalance !== undefined && { initialBalance }),
    }

    // lê dentro da transação, não o estado de antes dela
    const [current, count, settings] = await Promise.all([
      saved &&
        tx.bankAccount.findUniqueOrThrow({
          where: { id: saved.id },
          select: { isDefault: true, color: true },
        }),
      tx.bankAccount.count({ where: { userId: userDb.id } }),
      tx.userSettings.findUnique({
        where: { userId: userDb.id },
        select: { currency: true },
      }),
    ])
    // a primeira vira a padrão. Desmarcar não deixa a pessoa sem nenhuma: para
    // trocar, ela marca outra
    const main = isDefault || current?.isDefault || count === 0
    if (main && !current?.isDefault)
      await tx.bankAccount.updateMany({
        where: { userId: userDb.id },
        data: { isDefault: false },
      })

    return saved
      ? tx.bankAccount.update({
          where: { id: saved.id },
          data: { ...data, color: color || current!.color, isDefault: main },
        })
      : tx.bankAccount.create({
          data: {
            ...data,
            userId: userDb.id,
            currency: settings?.currency || 'BRL',
            color: color || CARD_COLORS[0],
            isDefault: main,
          },
        })
  })
}

/** Troca o visual de um cartão ou banco, só para assinantes. */
export async function UpdateCardStyle(form: CardStyleSchemaType) {
  const { id, cardStyle, color } = CardStyleSchema.parse(form)
  const userDb = await getUserDb()
  if (!(await isSubscriber(userDb.id))) throw new PlanAccessError('expired')

  const { count } = await prisma.bankAccount.updateMany({
    where: { id, userId: userDb.id },
    data: { cardStyle, color },
  })
  if (!count) {
    const t = await getTranslations('AccountErrors')
    throw new Error(t('accountNotFound'))
  }
}
