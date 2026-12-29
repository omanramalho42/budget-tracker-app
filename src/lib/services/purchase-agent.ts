import 'server-only'
import type { Prisma } from '@prisma/client'
import { z } from 'zod'

import { notifyBudgetAfterExpense } from '@/lib/budget-after-write'
import { getNextInvoiceDates } from '@/lib/credit-card'
import { prisma } from '@/lib/prisma'
import {
  bundleTotals,
  deliveryStatus,
  itemCents,
  primaryPicks,
  rankOffers,
  safeSpend,
  toCents,
  type BudgetInputs,
} from '@/lib/purchase-budget'
import { formatDay, parseDay, remainingAmount } from '@/lib/reminders'
import { markWishBought } from '@/lib/services/wish-list'
import { uncategorized } from '@/lib/uncategorized'
import { updateTransactionHistory } from '@/lib/update-transaction-history'
import { todayInBrazil } from '@/lib/whatsapp-assistant/understand'
import {
  WishSchema,
  type AddOfferInput,
  type ApprovePurchaseInput,
  type PreparePurchaseInput,
  type SetOfferInput,
} from '@/schema/purchase'
import { manualPayment } from '@/services/payment'
import { productSearch } from '@/services/product-search'
import { pickVaried } from '@/services/product-search/distinct'

/** Depois disso, preços e saldo mudaram demais para aprovar. */
const EXPIRES_IN_MS = 48 * 60 * 60 * 1000
const OFFERS_PER_SLOT = 10
/** O PriceWise abre cada anúncio na hora; a rota tem 60 segundos. */
const SEARCH_TIMEOUT_MS = 50_000
/** Uma busca parada há mais que isso caiu, e pode ser refeita. */
const STUCK_SEARCH_MS = 90_000

/** Etapas mostradas no cartão. A posição é o `stepIndex`. */
const STEPS = ['understand', 'budget', 'search', 'compare', 'approve'] as const
export type StepLabel = (typeof STEPS)[number]
const SEARCH = STEPS.indexOf('search')
const COMPARE = STEPS.indexOf('compare')
const APPROVE = STEPS.indexOf('approve')

type Tx = Prisma.TransactionClient

/** Saldo, fatura, contas, reservas e limite da categoria, em uma moeda. */
export async function loadBudget(
  userId: string,
  {
    categoryId,
    budget,
    currency,
  }: { categoryId: string | null; budget: number | null; currency: string },
  db: Tx = prisma,
  now = new Date(),
): Promise<BudgetInputs> {
  const today = parseDay(todayInBrazil(now))
  const year = today.getUTCFullYear()
  const month = today.getUTCMonth()
  const monthStart = new Date(Date.UTC(year, month, 1))
  const nextMonth = new Date(Date.UTC(year, month + 1, 1))
  const [accounts, reminders, goals, limits, spent] = await Promise.all([
    db.bankAccount.findMany({
      where: { userId, currency, type: { not: 'INVESTMENT' } },
      select: {
        id: true,
        type: true,
        initialBalance: true,
        closingDay: true,
        dueDay: true,
      },
    }),
    db.reminder.findMany({
      where: {
        userId,
        currency,
        kind: 'payable',
        settledAt: null,
        dueDate: { lt: nextMonth },
      },
      select: { amount: true, paidAmount: true },
    }),
    db.savingsDeposit.aggregate({
      where: {
        // num cofrinho em conjunto, só o que esta pessoa guardou
        OR: [{ authorId: userId }, { authorId: null, goal: { userId } }],
        goal: { currency, archived: false },
      },
      _sum: { amount: true },
    }),
    categoryId
      ? db.financialAssistant.findMany({
          where: {
            userId,
            categoryId,
            currency,
            kind: 'CATEGORY_BUDGET',
            enabled: true,
            limitCents: { not: null },
          },
          select: { limitCents: true },
        })
      : [],
    categoryId
      ? db.transaction.aggregate({
          where: {
            userId,
            categoryId,
            isActive: true,
            type: 'expanse',
            date: { gte: monthStart, lt: nextMonth },
            // sem conta, o gasto está na moeda da pessoa
            OR: [{ accountId: null }, { account: { currency } }],
          },
          _sum: { amount: true },
        })
      : null,
  ])

  /** Saldo da conta com os lançamentos até o fim do dia `until`. */
  const balance = async (
    account: { id: string; initialBalance: number },
    until: Date,
  ) => {
    const totals = await db.transaction.groupBy({
      by: ['type'],
      where: {
        userId,
        accountId: account.id,
        isActive: true,
        date: { lt: new Date(until.getTime() + 86_400_000) },
      },
      _sum: { amount: true },
    })
    const sum = (type: string) =>
      totals.find((total) => total.type === type)?._sum.amount ?? 0
    return account.initialBalance + sum('income') - sum('expanse')
  }
  const cards = accounts.filter(({ type }) => type === 'CREDIT_CARD')
  const cash = accounts.filter(({ type }) => type !== 'CREDIT_CARD')
  const [balances, invoices] = await Promise.all([
    Promise.all(cash.map((account) => balance(account, today))),
    Promise.all(
      cards.map(async (card) => {
        // a próxima fatura inclui as parcelas que caem até o fechamento
        let until = today
        if (card.closingDay && card.dueDay) {
          const { closing } = getNextInvoiceDates(
            card.closingDay,
            card.dueDay,
            // o cálculo usa o dia local
            new Date(year, month, today.getUTCDate()),
          )
          until = new Date(
            Date.UTC(
              closing.getFullYear(),
              closing.getMonth(),
              closing.getDate(),
            ),
          )
        }
        return Math.max(0, -(await balance(card, until)))
      }),
    ),
  ])
  const sum = (values: number[]) =>
    values.reduce((total, value) => total + toCents(value), 0) / 100
  const limitCents = limits.map((limit) => limit.limitCents ?? 0)

  return {
    cash: cash.length ? sum(balances) : null,
    invoice: sum(invoices),
    bills: sum(reminders.map(remainingAmount)),
    reserved: Math.max(0, sum([goals._sum.amount ?? 0])),
    categoryLeft: limitCents.length
      ? (Math.min(...limitCents) - toCents(spent?._sum.amount ?? 0)) / 100
      : null,
    budget,
  }
}

async function findCategory(userId: string, name: string | null | undefined) {
  return name
    ? prisma.category.findFirst({
        where: {
          userId,
          type: 'expanse',
          name: { equals: name, mode: 'insensitive' },
        },
        select: { id: true, name: true },
      })
    : null
}

/** Pacote pronto para ser gravado junto com a resposta do Monny. */
export type PurchaseDraft =
  Prisma.PurchaseBundleUncheckedCreateWithoutMessageInput

/**
 * Calcula o teto e monta o pacote, sem gravar nada. Os itens com preço já entram
 * escolhidos; os outros esperam a busca, que o cartão pede ao aparecer.
 */
export async function preparePurchase(
  userId: string,
  input: PreparePurchaseInput,
) {
  const [settings, category] = await Promise.all([
    prisma.userSettings.findUnique({
      where: { userId },
      select: { currency: true },
    }),
    findCategory(userId, input.category),
  ])
  const currency = settings?.currency || 'BRL'
  const inputs = await loadBudget(userId, {
    categoryId: category?.id ?? null,
    budget: input.budget ?? null,
    currency,
  })
  const items = input.items.flatMap((item, slot) =>
    item.price
      ? [
          {
            slot,
            title: item.title,
            recipient: item.recipient || null,
            merchant: item.merchant || null,
            productUrl: item.productUrl || null,
            price: item.price,
            shippingCost: item.shippingCost ?? null,
            estimatedDeliveryAt: item.estimatedDeliveryAt
              ? parseDay(item.estimatedDeliveryAt)
              : null,
            status: 'SELECTED' as const,
            source: 'user',
            paymentMethod: item.paymentMethod ?? null,
            paymentPayload: item.paymentPayload || null,
          },
        ]
      : [],
  )
  const missing = input.items.length - items.length
  const canSearch = productSearch() !== null
  const searching = missing > 0 && canSearch
  const draft: PurchaseDraft = {
    userId,
    title: input.title,
    currency,
    categoryId: category?.id ?? null,
    budget: input.budget ?? null,
    deliveryDeadline: input.deliveryDeadline
      ? parseDay(input.deliveryDeadline)
      : null,
    buyAt: input.buyAt ? parseDay(input.buyAt) : null,
    wishes: input.items.map(({ title, recipient }) => ({
      title,
      recipient: recipient || null,
    })),
    expiresAt: new Date(Date.now() + EXPIRES_IN_MS),
    items: { create: items },
    steps: {
      create: STEPS.map((label, stepIndex) => ({
        label,
        stepIndex,
        status:
          stepIndex < SEARCH
            ? 'DONE'
            : stepIndex === APPROVE || searching
              ? 'PENDING'
              : 'SKIPPED',
      })),
    },
  }
  const spend = safeSpend(inputs)
  return {
    draft,
    category,
    inputs,
    spend,
    totals: bundleTotals(items, spend.limit),
    missing,
    canSearch,
    currency,
  }
}

/**
 * Prepara um pacote fora do chat, sem IA e sem créditos. Ele nasce em uma
 * conversa, para a pessoa poder continuar com o Monny.
 */
export async function startPurchase(
  userId: string,
  input: PreparePurchaseInput,
  { question, answer }: { question: string; answer: string },
) {
  const { draft } = await preparePurchase(userId, input)
  await prisma.assistantConversation.create({
    data: {
      userId,
      title: input.title,
      messages: {
        create: [
          { role: 'user', content: question },
          {
            role: 'assistant',
            content: answer,
            purchases: { create: draft },
          },
        ],
      },
    },
  })
}

/** Pacotes recentes, abertos ou aprovados, do mais novo para o mais antigo. */
export const recentPurchases = async (userId: string) =>
  (
    await prisma.purchaseBundle.findMany({
      where: {
        userId,
        status: { in: ['PENDING', 'APPROVED'] },
        expiresAt: { gt: new Date() },
      },
      select: { id: true, message: { select: { conversationId: true } } },
      orderBy: { createdAt: 'desc' },
      take: 5,
    })
  ).map(({ id, message }) => ({ id, conversationId: message.conversationId }))

const include = {
  items: { orderBy: [{ slot: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }] },
  steps: { orderBy: { stepIndex: 'asc' } },
  category: { select: { name: true, icon: true } },
} satisfies Prisma.PurchaseBundleInclude

type Bundle = Prisma.PurchaseBundleGetPayload<{ include: typeof include }>

const wishesOf = (bundle: { wishes: unknown }) =>
  z.array(WishSchema).parse(bundle.wishes)

const isExpired = (bundle: { status: string; expiresAt: Date }) =>
  bundle.status === 'EXPIRED' ||
  (bundle.status === 'PENDING' && bundle.expiresAt <= new Date())

/** A conta guardada na aprovação, para o cartão mostrar o que valia no dia. */
const snapshotSchema = z.object({
  cash: z.number().nullable(),
  invoice: z.number(),
  bills: z.number(),
  reserved: z.number(),
  categoryLeft: z.number().nullable(),
  budget: z.number().nullable(),
})

/** O pacote como o cartão mostra, ou null se não for da pessoa. */
export async function getPurchase(userId: string, id: string) {
  const bundle = await prisma.purchaseBundle.findFirst({
    where: { id, userId },
    include,
  })
  if (!bundle) return null
  const saved = snapshotSchema.safeParse(bundle.budgetImpactSnapshot)
  const inputs = saved.success ? saved.data : await loadBudget(userId, bundle)
  const spend = safeSpend(inputs)
  const approved = bundle.status === 'APPROVED'
  const search = bundle.steps[SEARCH]
  const kept = new Set(
    (
      await prisma.wishItem.findMany({
        where: {
          userId,
          status: { not: 'dropped' },
          offerId: { in: bundle.items.map((item) => item.id) },
        },
        select: { offerId: true },
      })
    ).map(({ offerId }) => offerId),
  )
  const slots = wishesOf(bundle).map((wish, slot) => {
    const items = bundle.items.filter(
      (item) => item.slot === slot && item.status !== 'DISCARDED',
    )
    return {
      wish,
      items,
      // o Monny só sugere o que ele mesmo buscou
      offers: items.filter(({ source }) => source !== 'user'),
      chosen: items.find(({ status }) => status === 'SELECTED') ?? null,
    }
  })
  const picks = primaryPicks(slots, {
    deadline: bundle.deliveryDeadline,
    limit: spend.limit,
  })
  return {
    id: bundle.id,
    title: bundle.title,
    status: isExpired(bundle) ? ('EXPIRED' as const) : bundle.status,
    currency: bundle.currency,
    category: bundle.category,
    deliveryDeadline:
      bundle.deliveryDeadline && formatDay(bundle.deliveryDeadline),
    buyAt: bundle.buyAt && formatDay(bundle.buyAt),
    today: todayInBrazil(),
    inputs,
    ...spend,
    totals: bundleTotals(bundle.items, spend.limit),
    canSearch: productSearch() !== null,
    // a tela pede a busca; uma que caiu no meio pode recomeçar
    needsSearch:
      search?.status === 'PENDING' ||
      (search?.status === 'RUNNING' &&
        search.updatedAt.getTime() < Date.now() - STUCK_SEARCH_MS),
    steps: bundle.steps.map(({ label, status }) => ({
      label: label as StepLabel,
      status,
    })),
    slots: slots.map(({ wish, items }, slot) => ({
      ...wish,
      offers: rankOffers(items, bundle.deliveryDeadline)
        // o que a pessoa trouxe vem antes; a ordem não muda quando ela escolhe
        .sort(
          (a, b) => Number(b.source === 'user') - Number(a.source === 'user'),
        )
        .map((item) => ({
          id: item.id,
          /** Já está na lista de desejos. */
          wished: kept.has(item.id),
          title: item.title,
          merchant: item.merchant,
          url: item.productUrl,
          imageUrl: item.imageUrl,
          price: item.price,
          shippingCost: item.shippingCost,
          total: itemCents(item) / 100,
          estimatedDeliveryAt:
            item.estimatedDeliveryAt && formatDay(item.estimatedDeliveryAt),
          delivery: deliveryStatus(
            item.estimatedDeliveryAt,
            bundle.deliveryDeadline,
          ),
          selected: item.status === 'SELECTED',
          isPrimaryPick: item === picks[slot],
          example: item.source === 'mock',
          // link de pagamento e Pix só aparecem depois da aprovação
          payment:
            approved && item.status === 'SELECTED'
              ? manualPayment.prepare(item)
              : null,
        })),
    })),
  }
}
export type Purchase = NonNullable<Awaited<ReturnType<typeof getPurchase>>>
export type PurchaseOffer = Purchase['slots'][number]['offers'][number]

export type PurchaseProblem =
  | 'closed'
  | 'expired'
  | 'changed'
  | 'over'
  | 'currency'

/**
 * Trava o pacote até o fim da transação, para dois toques não se cruzarem.
 * Devolve o motivo quando ele não pode mais mudar.
 */
async function lockOpen(
  tx: Tx,
  userId: string,
  id: string,
): Promise<{ bundle: Bundle } | { problem: PurchaseProblem }> {
  await tx.$queryRaw`SELECT "id" FROM "PurchaseBundle" WHERE "id" = ${id} FOR UPDATE`
  const bundle = await tx.purchaseBundle.findFirst({
    where: { id, userId },
    include,
  })
  if (!bundle) return { problem: 'closed' }
  if (isExpired(bundle)) {
    await tx.purchaseBundle.update({
      where: { id },
      data: { status: 'EXPIRED' },
    })
    return { problem: 'expired' }
  }
  return bundle.status === 'PENDING' ? { bundle } : { problem: 'closed' }
}

type Result = { problem: PurchaseProblem | null }

const setStep = (
  tx: Tx,
  bundleId: string,
  stepIndex: number,
  status: 'RUNNING' | 'DONE' | 'SKIPPED' | 'FAILED',
) =>
  tx.agentRunLog.updateMany({
    where: { bundleId, stepIndex },
    data: { status },
  })

/**
 * Procura ofertas para os itens que ainda não têm nenhuma. Se um item falhar, os
 * outros ficam gravados e a pessoa pode tentar de novo só o que faltou. Só uma busca roda por vez; as outras chamadas voltam na hora.
 */
export async function searchPurchase(userId: string, id: string) {
  const provider = productSearch()
  if (!provider) return
  const bundle = await prisma.purchaseBundle.findFirst({
    where: { id, userId, status: 'PENDING', expiresAt: { gt: new Date() } },
    include,
  })
  if (!bundle) return
  const claim = await prisma.agentRunLog.updateMany({
    where: {
      bundleId: id,
      stepIndex: SEARCH,
      OR: [
        { status: { in: ['PENDING', 'FAILED'] } },
        {
          status: 'RUNNING',
          updatedAt: { lt: new Date(Date.now() - STUCK_SEARCH_MS) },
        },
      ],
    },
    data: { status: 'RUNNING' },
  })
  if (!claim.count) return

  const empty = wishesOf(bundle).flatMap((wish, slot) =>
    bundle.items.some((item) => item.slot === slot) ? [] : [{ wish, slot }],
  )
  const signal = AbortSignal.timeout(SEARCH_TIMEOUT_MS)
  const results = await Promise.allSettled(
    empty.map(({ wish }) =>
      provider.search({ text: wish.title, currency: bundle.currency, signal }),
    ),
  )
  for (const result of results)
    if (result.status === 'rejected')
      console.error('Falha ao buscar ofertas de um item.', result.reason)
  const failed = results.some(({ status }) => status === 'rejected')

  await prisma.$transaction(async (tx) => {
    const locked = await lockOpen(tx, userId, id)
    if ('problem' in locked) {
      await setStep(tx, id, SEARCH, 'SKIPPED')
      return
    }
    await setStep(tx, id, SEARCH, failed ? 'FAILED' : 'DONE')
    const { bundle: current } = locked
    const { deliveryDeadline: deadline } = current
    // a pessoa pode ter incluído uma opção durante a busca
    const found = empty.flatMap(({ slot, wish }, index) => {
      const result = results[index]
      const taken = current.items.some((item) => item.slot === slot)
      const offers =
        !taken && result.status === 'fulfilled'
          ? pickVaried(
              rankOffers(
                result.value.filter(({ available }) => available),
                deadline,
              ),
              OFFERS_PER_SLOT,
            )
          : []
      return offers.map((offer) => ({ slot, wish, offer }))
    })
    await tx.purchaseBundleItem.createMany({
      data: found.map(({ slot, wish, offer }) => ({
        bundleId: id,
        slot,
        title: offer.title.slice(0, 200),
        recipient: wish.recipient ?? null,
        merchant: offer.merchant,
        productUrl: offer.url,
        imageUrl: offer.imageUrl,
        price: offer.price,
        shippingCost: offer.shippingCost,
        estimatedDeliveryAt: offer.estimatedDeliveryAt,
        source: offer.source,
        paymentMethod: offer.url ? ('LINK' as const) : null,
      })),
    })
    if (!failed || found.length) await setStep(tx, id, COMPARE, 'DONE')
  })
}

/** "Quero esse", tirar a escolha ou descartar uma opção. */
export async function setOffer(
  userId: string,
  { itemId, status }: SetOfferInput,
): Promise<Result> {
  const item = await prisma.purchaseBundleItem.findFirst({
    where: { id: itemId, bundle: { userId } },
    select: { bundleId: true, slot: true },
  })
  if (!item) return { problem: 'closed' }
  return prisma.$transaction(async (tx) => {
    const locked = await lockOpen(tx, userId, item.bundleId)
    if ('problem' in locked) return locked
    if (status === 'SELECTED')
      // só uma opção por item: a anterior volta a ser candidata
      await tx.purchaseBundleItem.updateMany({
        where: { ...item, status: 'SELECTED' },
        data: { status: 'CANDIDATE' },
      })
    await tx.purchaseBundleItem.update({
      where: { id: itemId },
      data: { status },
    })
    return { problem: null }
  })
}

/** Inclui uma opção que a pessoa achou por conta própria, já escolhida. */
export async function addOffer(
  userId: string,
  { bundleId, slot, estimatedDeliveryAt, ...offer }: AddOfferInput,
): Promise<Result> {
  return prisma.$transaction(async (tx) => {
    const locked = await lockOpen(tx, userId, bundleId)
    if ('problem' in locked) return locked
    const wish = wishesOf(locked.bundle)[slot]
    if (!wish) return { problem: 'closed' }
    await tx.purchaseBundleItem.updateMany({
      where: { bundleId, slot, status: 'SELECTED' },
      data: { status: 'CANDIDATE' },
    })
    await tx.purchaseBundleItem.create({
      data: {
        ...offer,
        bundleId,
        slot,
        recipient: wish.recipient ?? null,
        estimatedDeliveryAt: estimatedDeliveryAt
          ? parseDay(estimatedDeliveryAt)
          : null,
        status: 'SELECTED',
        source: 'user',
      },
    })
    return { problem: null }
  })
}

export async function rejectPurchase(
  userId: string,
  id: string,
): Promise<Result> {
  return prisma.$transaction(async (tx) => {
    const locked = await lockOpen(tx, userId, id)
    if ('problem' in locked) return locked
    await tx.purchaseBundle.update({
      where: { id },
      data: { status: 'REJECTED' },
    })
    await setStep(tx, id, APPROVE, 'SKIPPED')
    return { problem: null }
  })
}

const PAYMENT_METHOD = {
  PIX: 'MOBILE_PAYMENT',
  CREDIT_CARD: 'CARD',
} as const

/**
 * Aprova o pacote e lança um gasto por item escolhido, tudo junto ou nada. O app
 * não paga: devolve depois o link ou o Pix para a pessoa concluir.
 */
export async function approvePurchase(
  userId: string,
  { id, seenTotal, acceptOver, accountId }: ApprovePurchaseInput,
): Promise<Result> {
  const result = await prisma.$transaction(async (tx): Promise<Result> => {
    // uma aprovação por vez: a segunda já enxerga o gasto da primeira no teto
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR NO KEY UPDATE`
    const locked = await lockOpen(tx, userId, id)
    if ('problem' in locked) return locked
    const { bundle } = locked
    if (accountId) {
      const account = await tx.bankAccount.findFirst({
        where: { id: accountId, userId },
        select: { currency: true },
      })
      if (!account) throw new Error('Account not found')
      // o valor entraria na conta sem conversão
      if (account.currency !== bundle.currency) return { problem: 'currency' }
    }
    const inputs = await loadBudget(userId, bundle, tx)
    const { limit } = safeSpend(inputs)
    const totals = bundleTotals(bundle.items, limit)
    if (!totals.count || toCents(totals.total) !== toCents(seenTotal))
      return { problem: 'changed' }
    if (totals.over && !acceptOver) return { problem: 'over' }

    const category =
      (bundle.categoryId &&
        (await tx.category.findUnique({ where: { id: bundle.categoryId } }))) ||
      (await uncategorized(userId, 'expanse', tx))
    const date = parseDay(todayInBrazil())
    const created = []
    for (const item of bundle.items) {
      if (item.status !== 'SELECTED') continue
      const transaction = await tx.transaction.create({
        data: {
          userId,
          type: 'expanse',
          amount: itemCents(item) / 100,
          description: item.recipient
            ? `${item.title} (${item.recipient})`
            : item.title,
          date,
          categoryId: category.id,
          categoryIcon: category.icon,
          accountId,
          paymentMethod:
            item.paymentMethod === 'PIX' || item.paymentMethod === 'CREDIT_CARD'
              ? PAYMENT_METHOD[item.paymentMethod]
              : null,
          sourceApp: 'monny-purchase',
          sourceRefId: bundle.id,
          sourceRefLabel: bundle.title,
          fingerprint: `monny-purchase:${item.id}`,
        },
      })
      await tx.purchaseBundleItem.update({
        where: { id: item.id },
        data: { transactionId: transaction.id },
      })
      // o que estava na lista de desejos sai dela sozinho
      await markWishBought(
        tx,
        userId,
        { offerId: item.id },
        { transactionId: transaction.id, date },
      )
      created.push(transaction)
    }
    await updateTransactionHistory(tx, userId, created, 1)
    await tx.purchaseBundle.update({
      where: { id },
      data: { status: 'APPROVED', budgetImpactSnapshot: inputs },
    })
    await setStep(tx, id, APPROVE, 'DONE')
    return { problem: null }
  })
  if (!result.problem) await notifyBudgetAfterExpense(userId)
  return result
}

/** Os pacotes que ainda esperam a pessoa, para o Monny saber do que ela fala. */
export async function openPurchases(userId: string) {
  const bundles = await prisma.purchaseBundle.findMany({
    where: { userId, status: 'PENDING', expiresAt: { gt: new Date() } },
    include,
    orderBy: { createdAt: 'desc' },
    take: 5,
  })
  return bundles.map((bundle) => ({
    titulo: bundle.title,
    moeda: bundle.currency,
    querComprarEm: bundle.buyAt && formatDay(bundle.buyAt),
    prazoDeEntrega:
      bundle.deliveryDeadline && formatDay(bundle.deliveryDeadline),
    itens: wishesOf(bundle).map((wish, slot) => {
      const chosen = bundle.items.find(
        (item) => item.slot === slot && item.status === 'SELECTED',
      )
      return {
        item: wish.title,
        para: wish.recipient ?? undefined,
        escolhido: chosen && {
          nome: chosen.title,
          total: itemCents(chosen) / 100,
        },
      }
    }),
  }))
}
