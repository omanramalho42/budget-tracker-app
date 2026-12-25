'use server'

import { uncategorized } from '@/lib/uncategorized'
import { revalidateTag } from 'next/cache'
import { redirect } from 'next/navigation'

import { currentUser } from '@clerk/nextjs/server'

import { prisma } from '@/lib/prisma'
import { notifyBudgetAfterExpense } from '@/lib/budget-after-write'
import { requestPriceSync } from '@/lib/shared-prices'

import {
  CreateTransactionSchemaType,
  CreateTransactionSchema,
} from '@/schema/transaction'

import { recordCategoryChoice } from '@/lib/company-search'
import { calculateNextOcurrence } from '@/lib/helpers'
import { PAYMENTMETHOD } from '@prisma/client'
import { cloudinary } from '@/lib/cloudinary.config'

const mapPaymentMethod = (method?: string | null): PAYMENTMETHOD | null => {
  if (!method) return null

  const map: Record<string, PAYMENTMETHOD> = {
    credit: PAYMENTMETHOD.CARD,
    debit: PAYMENTMETHOD.BANK_TRANSFER,
    pix: PAYMENTMETHOD.MOBILE_PAYMENT,
  }

  return map[method] || null
}

export async function uploadToCloudinary(file: File) {
  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  try {
    return new Promise<{
      url: string
      resourceType: string
    }>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: 'tasks',
            resource_type: 'auto', // 👈 detecta imagem / vídeo / pdf
          },
          (error, result) => {
            if (error || !result) {
              return reject(error)
            }

            resolve({
              url: result.secure_url,
              resourceType: result.resource_type,
            })
          },
        )
        .end(buffer)
    })
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(error.message)
    }
  }
}

export async function CreateTransaction(form: CreateTransactionSchemaType) {
  // =============================
  // ✅ VALIDATION
  // =============================
  const parsedBody = CreateTransactionSchema.safeParse(form)

  if (!parsedBody.success) {
    throw new Error(parsedBody.error.message)
  }

  // =============================
  // 👤 USER
  // =============================
  const user = await currentUser()

  if (!user) {
    redirect('/sign-in')
  }

  // =============================
  // 🗄️ USER DB
  // =============================
  const userDb = await prisma.user.findFirst({
    where: { clerkUserId: user.id },
  })

  if (!userDb) {
    throw new Error('User not found')
  }

  // =============================
  // 📦 DATA EXTRACTION
  // =============================
  const {
    amount,
    category,
    newCategoryIcon,
    merchant,
    cnpj,
    date,
    type,
    description,
    receiptUrl,
    isRecurring,
    recurrenceInterval,
    installments,
    paymentMethod, // 👈 ADD
    accountId,
    items,
  } = parsedBody.data

  // =============================
  // 📂 CATEGORY
  // =============================
  const categoryKey = { name: category ?? '', userId: userDb.id, type }
  const categoryRow = !category
    ? await uncategorized(userDb.id, type)
    : newCategoryIcon
      ? // sugerida pelo CNPJ: só passa a existir quando a transação é salva
        await prisma.category.upsert({
          where: { name_userId_type: categoryKey },
          create: { ...categoryKey, icon: newCategoryIcon },
          update: {},
        })
      : await prisma.category.findFirst({ where: categoryKey })

  if (!categoryRow) {
    throw new Error('Category not found')
  }

  // =============================
  // 🏦 ACCOUNT (opcional)
  // =============================
  let finalAccountId: string | null = null

  if (accountId) {
    const accountRow = await prisma.bankAccount.findFirst({
      where: { id: accountId, userId: userDb.id },
    })

    if (!accountRow) {
      throw new Error('Account not found')
    }

    finalAccountId = accountRow.id
  }

  // =============================
  // 🧾 ITEMS (opcional, itens da nota fiscal)
  // =============================
  const validItems = (items || []).filter((item) => item.name.trim())

  // =============================
  // 🔢 INSTALLMENTS LOGIC
  // =============================
  const finalInstallments =
    recurrenceInterval === 'DAILY' ? 1 : installments || 1

  // =============================
  // 📆 TRANSACTION GENERATION
  // =============================
  let currentDate = new Date(date)

  const transactionsToCreate = []

  for (let i = 0; i < finalInstallments; i++) {
    const nextDate =
      i === 0
        ? currentDate
        : calculateNextOcurrence(currentDate, recurrenceInterval || 'MONTHLY')

    currentDate = nextDate

    const tx = {
      userId: userDb.id,
      amount: amount / finalInstallments,
      date: nextDate,
      description: description || merchant || '',
      ...(i === 0 &&
        (cnpj || merchant) && {
          sourceApp: 'receipt',
          sourceRefId: cnpj || null,
          sourceRefLabel: merchant || null,
        }),
      type,
      receiptUrl,
      categoryIcon: categoryRow.icon,
      categoryId: categoryRow.id,

      isRecurring: isRecurring || false,
      recurrenceInterval: recurrenceInterval || null,
      nextRecurringDate:
        isRecurring && recurrenceInterval
          ? calculateNextOcurrence(nextDate, recurrenceInterval)
          : null,

      paymentMethod: mapPaymentMethod(paymentMethod), // ✅ FIX
      accountId: finalAccountId,

      // itens da nota ficam ligados à primeira parcela (compra original)
      ...(i === 0 &&
        validItems.length > 0 && {
          items: {
            create: validItems.map((item) => ({
              name: item.name.trim(),
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              totalPrice: item.totalPrice,
              kind: item.kind,
              detail: item.kind === 'service' ? item.detail : null,
              unit: item.unit,
              size: item.size,
            })),
          },
        }),
    }

    transactionsToCreate.push(tx)
  }

  // =============================
  // 💾 DATABASE TRANSACTION
  // =============================
  try {
    const result = await prisma.$transaction([
      ...transactionsToCreate.map((tx) => {
        return prisma.transaction.create({ data: tx })
      }),

      prisma.monthHistory.upsert({
        where: {
          day_month_year_userId: {
            userId: userDb.id,
            day: date.getUTCDate(),
            month: date.getUTCMonth(),
            year: date.getUTCFullYear(),
          },
        },
        create: {
          userId: userDb.id,
          day: date.getUTCDate(),
          month: date.getUTCMonth(),
          year: date.getUTCFullYear(),
          expanse: type === 'expanse' ? amount : 0,
          income: type === 'income' ? amount : 0,
        },
        update: {
          expanse: {
            increment: type === 'expanse' ? amount : 0,
          },
          income: {
            increment: type === 'income' ? amount : 0,
          },
        },
      }),

      prisma.yearHistory.upsert({
        where: {
          month_year_userId: {
            userId: userDb.id,
            month: date.getUTCMonth(),
            year: date.getUTCFullYear(),
          },
        },
        create: {
          userId: userDb.id,
          month: date.getUTCMonth(),
          year: date.getUTCFullYear(),
          expanse: type === 'expanse' ? amount : 0,
          income: type === 'income' ? amount : 0,
        },
        update: {
          expanse: {
            increment: type === 'expanse' ? amount : 0,
          },
          income: {
            increment: type === 'income' ? amount : 0,
          },
        },
      }),
    ])

    if (type === 'expanse') {
      if (cnpj)
        await recordCategoryChoice(userDb.id, cnpj, categoryRow.name)
      await notifyBudgetAfterExpense(userDb.id)
      await requestPriceSync(userDb.id)
    }
    return result
  } catch (error) {
    throw error
  }
}
