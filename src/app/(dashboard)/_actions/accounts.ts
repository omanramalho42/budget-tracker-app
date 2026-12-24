'use server'

import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { currentUser } from '@clerk/nextjs/server'

import { isSubscriber, PlanAccessError } from '@/lib/billing-access'
import { prisma } from '@/lib/prisma'

import {
  CreateBankAccountSchema,
  CreateBankAccountSchemaType,
  DeleteBankAccountSchema,
  DeleteBankAccountSchemaType,
  BANK_INSTITUTIONS,
  CARD_COLORS,
  CardStyleSchema,
  CardStyleSchemaType,
  CreditCardSchema,
  CreditCardSchemaType,
  UpdateCreditCardSchema,
  UpdateCreditCardSchemaType,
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

// ---------------------------------------------------------------------------
// Cartões de crédito: nome, limite e dias de fechamento/vencimento da fatura.
// São guardados como BankAccount do tipo CREDIT_CARD, então continuam
// funcionando como "conta" nas transações, no painel e na importação de fatura.
// ---------------------------------------------------------------------------

export async function CreateCreditCard(form: CreditCardSchemaType) {
  const t = await getTranslations('AccountErrors')
  const parsedBody = CreditCardSchema.safeParse(form)
  if (!parsedBody.success) throw new Error(parsedBody.error.message)

  const userDb = await getUserDb()
  const { name, creditLimit, closingDay, dueDay, color, isDefault } =
    parsedBody.data

  const existing = await prisma.bankAccount.findUnique({
    where: { userId_name: { userId: userDb.id, name } },
  })
  if (existing) throw new Error(t('theresAlreadyACardWithThat'))

  const [accountsCount, settings] = await Promise.all([
    prisma.bankAccount.count({ where: { userId: userDb.id } }),
    prisma.userSettings.findUnique({
      where: { userId: userDb.id },
      select: { currency: true },
    }),
  ])

  // o primeiro cartão cadastrado vira o padrão automaticamente
  const shouldBeDefault = isDefault || accountsCount === 0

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
        type: 'CREDIT_CARD',
        initialBalance: 0,
        creditLimit,
        closingDay,
        dueDay,
        currency: settings?.currency || 'BRL',
        color: color || CARD_COLORS[0],
        isDefault: shouldBeDefault,
      },
    })
  })
}

export async function UpdateCreditCard(form: UpdateCreditCardSchemaType) {
  const t = await getTranslations('AccountErrors')
  const parsedBody = UpdateCreditCardSchema.safeParse(form)
  if (!parsedBody.success) throw new Error(parsedBody.error.message)

  const userDb = await getUserDb()
  const { id, name, creditLimit, closingDay, dueDay, color, isDefault } =
    parsedBody.data

  const card = await prisma.bankAccount.findFirst({
    where: { id, userId: userDb.id },
  })
  if (!card) throw new Error(t('cardNotFound'))

  if (name !== card.name) {
    const sameName = await prisma.bankAccount.findUnique({
      where: { userId_name: { userId: userDb.id, name } },
    })
    if (sameName) throw new Error(t('theresAlreadyACardWithThat'))
  }

  return await prisma.$transaction(async (tx) => {
    // lê o estado de padrão dentro da transação, não o lido antes dela
    const current = await tx.bankAccount.findUniqueOrThrow({
      where: { id: card.id },
      select: { isDefault: true, color: true },
    })

    if (isDefault) {
      await tx.bankAccount.updateMany({
        where: { userId: userDb.id, id: { not: card.id } },
        data: { isDefault: false },
      })
    }

    return tx.bankAccount.update({
      where: { id: card.id },
      data: {
        name,
        // uma conta antiga editada aqui passa a ser tratada como cartão
        type: 'CREDIT_CARD',
        creditLimit,
        closingDay,
        dueDay,
        color: color || current.color,
        // desmarcar o padrão não deixa o usuário sem nenhum padrão: para
        // trocar, ele marca outro cartão
        isDefault: isDefault ? true : current.isDefault,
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
