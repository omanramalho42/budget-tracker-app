import 'server-only'
import Stripe from 'stripe'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { loadBillingAccount } from '@/lib/billing-access'
import { offerPercent, plans, planPrice, refundDeadline, type BillingInterval, type PaidPlan } from '@/lib/plan-catalog'
import { currentOffers, type PlanOffers } from '@/lib/stripe-prices'
import { duplicateSubscriptions, hasOpenSubscription } from '@/lib/duplicate-subscriptions'

export function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) throw new Error('Stripe não configurada.')
  return new Stripe(key, { timeout: 8000, maxNetworkRetries: 1 })
}

export function billingAppUrl() {
  const configured = process.env.STRIPE_BILLING_APP_URL
  if (!configured) throw new Error('URL do aplicativo não configurada para a Stripe.')
  const url = new URL(configured)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) {
    throw new Error('URL inválida para o retorno da Stripe.')
  }
  return new URL('/planos', url).href
}

/** Preços à venda: os do produto na Stripe ou, sem produto configurado, os do catálogo. */
export async function planOffers(plan: PaidPlan): Promise<PlanOffers> {
  const product = process.env['STRIPE_PRODUCT_' + plan]?.trim()
  if (!product || !process.env.STRIPE_SECRET_KEY) {
    return {
      1: { amount: planPrice(plan, 1) },
      3: { amount: planPrice(plan, 3) },
      12: { amount: planPrice(plan, 12) },
    }
  }
  const prices = await stripeClient().prices.list({
    product, active: true, currency: 'brl', type: 'recurring', limit: 100,
  })
  return currentOffers(prices.data)
}

/** Cupom da oferta do diagnóstico, criado na Stripe na primeira vez que é usado. */
async function quizCoupon(stripe: Stripe) {
  const id = 'budget-tracker-diagnostico-' + offerPercent
  try {
    await stripe.coupons.create({ id, percent_off: offerPercent, duration: 'once', name: 'Diagnóstico Budget Tracker' })
  } catch (error) {
    if (!(error instanceof Stripe.errors.StripeError) || error.code !== 'resource_already_exists') throw error
  }
  return id
}

/** `offerEnd` é quando acaba a oferta do diagnóstico; sem ela, vale o preço normal. */
export async function openCheckout(userId: string, plan: PaidPlan, months: BillingInterval, offerEnd: number | null = null) {
  if (!process.env.STRIPE_WEBHOOK_SECRET) throw new Error('Webhook da Stripe não configurado.')
  const stripe = stripeClient()
  const returnUrl = billingAppUrl()
  const offer = (await planOffers(plan))[months]
  if (!offer) throw new Error('O plano não tem preço para este período.')
  const { amount: price, priceId } = offer
  const coupon = offerEnd ? await quizCoupon(stripe) : ''
  await loadBillingAccount(userId)
  const checkoutUrl = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "userId" FROM "BillingAccount" WHERE "userId" = ${userId} FOR UPDATE`
    const account = await tx.billingAccount.findUniqueOrThrow({
      where: { userId }, include: { user: { select: { email: true } } },
    })
    // Vale mesmo que a Stripe não liste a assinatura, como em uma troca de chave.
    if (hasOpenSubscription(account)) return null
    let customerId = account.stripeCustomerId
    if (!customerId) {
      const customer = await stripe.customers.create(
        { email: account.user.email, metadata: { budgetTrackerUserId: userId } },
        { idempotencyKey: 'budget-tracker-customer-' + userId },
      )
      customerId = customer.id
      await tx.billingAccount.update({ where: { userId }, data: { stripeCustomerId: customerId } })
    }
    const customer = customerId
    // As sessões vêm antes: se uma for paga no meio, a assinatura já aparece abaixo
    // ou o cancelamento da sessão falha, e nunca se abre uma segunda cobrança.
    const sessions = await stripe.checkout.sessions.list({ customer, status: 'open', limit: 100 })
    const subscriptions = await stripe.subscriptions.list({ customer, status: 'all', limit: 100 })
    const hasSubscription = subscriptions.data.some(({ status }) =>
      status !== 'canceled' && status !== 'incomplete_expired',
    )
    if (hasSubscription) return null
    const matching = sessions.data.find(({ metadata, url }) =>
      url && metadata?.plan === plan && metadata.months === String(months) && metadata.price === String(price) && (metadata.priceId ?? '') === (priceId ?? '') &&
      (metadata.coupon ?? '') === coupon,
    )
    if (matching?.url) return matching.url
    for (const session of sessions.data) await stripe.checkout.sessions.expire(session.id)
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer,
      success_url: returnUrl + '?pagamento=confirmando',
      cancel_url: returnUrl,
      metadata: { plan, months: String(months), price: String(price), ...(priceId ? { priceId } : {}), ...(coupon ? { coupon } : {}) },
      ...(offerEnd ? {
        discounts: [{ coupon }],
        // A Stripe exige ao menos 30 minutos para pagar.
        expires_at: Math.ceil(Math.max(offerEnd, Date.now() + 31 * 60_000) / 1000),
      } : {}),
      subscription_data: { metadata: { budgetTrackerUserId: userId, plan } },
      line_items: [priceId ? { price: priceId, quantity: 1 } : {
        quantity: 1,
        price_data: {
          currency: 'brl',
          unit_amount: price,
          product_data: { name: 'Budget Tracker ' + plans[plan].label },
          recurring: {
            interval: months === 12 ? 'year' : 'month',
            interval_count: months === 3 ? 3 : 1,
          },
        },
      }],
    })
    if (!session.url) throw new Error('Checkout indisponível.')
    return session.url
  }, { timeout: 30_000 })
  return checkoutUrl ?? openBillingPortal(userId)
}

export async function openBillingPortal(userId: string) {
  const account = await loadBillingAccount(userId)
  if (!account.stripeCustomerId) return '/planos'
  // Recupera o plano se algum aviso da Stripe se perdeu.
  await reconcileStripeCustomer(account.stripeCustomerId)
  const portal = await stripeClient().billingPortal.sessions.create({
    customer: account.stripeCustomerId, return_url: billingAppUrl(),
  })
  return portal.url
}

/** Devolve tudo o que foi pago e responde quanto, em centavos. */
async function refundSubscription(stripe: Stripe, subscription: string) {
  const invoices = await stripe.invoices.list({ subscription, status: 'paid', limit: 100 })
  let total = 0
  for (const invoice of invoices.data) {
    if (!invoice.amount_paid) continue
    total += invoice.amount_paid
    const payments = await stripe.invoicePayments.list({ invoice: invoice.id, status: 'paid', limit: 100 })
    if (!payments.data.length) throw new Error('Pagamento da fatura não encontrado.')
    for (const { payment } of payments.data) {
      const source = payment.payment_intent
        ? { payment_intent: idOf(payment.payment_intent) }
        : payment.charge ? { charge: idOf(payment.charge) } : null
      if (!source) throw new Error('Pagamento sem reembolso automático.')
      try {
        const { status } = await stripe.refunds.create({ ...source, reason: 'requested_by_customer' })
        if (status === 'failed' || status === 'canceled') throw new Error('Reembolso recusado.')
      } catch (error) {
        // Uma tentativa anterior pode ter reembolsado e falhado ao cancelar.
        if (!(error instanceof Stripe.errors.StripeError) || error.code !== 'charge_already_refunded') throw error
      }
    }
  }
  return total
}

function idOf(value: string | { id: string }) {
  return typeof value === 'string' ? value : value.id
}

/** O reembolso vale uma vez por conta: a assinatura atual só o tem se nenhuma outra teve. */
export async function usedRefund(
  userId: string,
  currentSubscription: string | null,
  db: Prisma.TransactionClient = prisma,
) {
  const other = await db.planSubscription.findFirst({
    where: { userId, refundedAt: { not: null }, duplicate: false, NOT: { id: currentSubscription ?? '' } },
    select: { id: true },
  })
  return other !== null
}

/** Um reembolso pode ter ficado pela metade: só vale tentar de novo se a Stripe não o recusou. */
function mayHaveRefunded(error: unknown) {
  return error instanceof Stripe.errors.StripeConnectionError || error instanceof Stripe.errors.StripeAPIError
}

/**
 * Nos primeiros 7 dias da primeira vez, devolve tudo e encerra na hora; fora
 * disso, só deixa de renovar. `refund` é o que a pessoa confirmou na tela: se
 * isso não vale mais, nada muda e a resposta é false.
 */
export async function cancelPlan(userId: string, refund: boolean) {
  const stripe = stripeClient()
  const started = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "userId" FROM "BillingAccount" WHERE "userId" = ${userId} FOR UPDATE`
    const account = await tx.billingAccount.findUniqueOrThrow({ where: { userId } })
    if (!account.stripeCustomerId || !account.stripeSubscriptionId) throw new Error('Assinatura não encontrada.')
    const customer = account.stripeCustomerId
    const subscription = await stripe.subscriptions.retrieve(account.stripeSubscriptionId)
    const { id } = subscription
    const refunding = await tx.planSubscription.findFirst({ where: { id, refundedAt: { not: null } } })
    // Já cancelada em outra aba: basta atualizar a conta.
    if (subscription.status === 'canceled' && !refunding) return { customer }
    const refundable = refunding !== null || (
      new Date() < refundDeadline(new Date(subscription.start_date * 1000)) && !(await usedRefund(userId, id, tx))
    )
    if (refundable !== refund) return null
    if (!refund) {
      await stripe.subscriptions.update(id, { cancel_at_period_end: true })
      return { customer }
    }
    // Fica gravado antes de chamar a Stripe: se algo falhar no meio, a próxima
    // tentativa continua o reembolso, mesmo depois do prazo.
    if (!refunding) {
      await saveSubscription(tx, userId, subscription)
      await tx.planSubscription.update({ where: { id }, data: { refundedAt: new Date() } })
    }
    return { customer, refundId: id }
  }, { timeout: 30_000 })
  if (!started) return false
  if (started.refundId) await refundAndCancel(stripe, userId, started.refundId)
  await reconcileStripeCustomer(started.customer)
  return started.refundId ? 'refunded' : 'canceled'
}

async function refundAndCancel(stripe: Stripe, userId: string, id: string) {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "userId" FROM "BillingAccount" WHERE "userId" = ${userId} FOR UPDATE`
    // O reembolso vem antes: se ele falhar, a pessoa ainda tem o plano e pode repetir.
    const refundedCents = await refundSubscription(stripe, id).catch(async (error: unknown) => {
      if (mayHaveRefunded(error)) throw error
      await tx.planSubscription.update({ where: { id }, data: { refundedAt: null } })
      return { error }
    })
    if (typeof refundedCents !== 'number') return refundedCents
    await tx.planSubscription.update({ where: { id }, data: { refundedCents } })
  }, { timeout: 60_000 }).then((failure) => {
    if (failure) throw failure.error
  })
}

async function saveSubscription(tx: Prisma.TransactionClient, userId: string, subscription: Stripe.Subscription) {
  const { plan } = subscription.metadata
  const item = subscription.items.data[0]
  if (!isPlan(plan) || !item) return
  const { recurring, unit_amount } = item.price
  const date = (seconds: number | null | undefined) => seconds ? new Date(seconds * 1000) : null
  const data = {
    plan,
    status: subscription.status,
    amountCents: (unit_amount ?? 0) * (item.quantity ?? 1),
    months: (recurring?.interval_count ?? 1) * (recurring?.interval === 'year' ? 12 : 1),
    startedAt: new Date(subscription.start_date * 1000),
    canceledAt: date(subscription.canceled_at),
    endsAt: date(subscription.ended_at ?? subscription.cancel_at ??
      (subscription.cancel_at_period_end ? item.current_period_end : null)),
  }
  await tx.planSubscription.upsert({
    where: { id: subscription.id },
    create: { id: subscription.id, userId, ...data },
    update: data,
  })
}

function isPlan(value: string | undefined): value is PaidPlan {
  return value === 'PREMIUM' || value === 'DELUXE'
}

export async function reconcileStripeCustomer(customer: string) {
  const stripe = stripeClient()
  const account = await prisma.billingAccount.findUnique({
    where: { stripeCustomerId: customer }, select: { userId: true },
  })
  if (!account) return

  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "userId" FROM "BillingAccount" WHERE "userId" = ${account.userId} FOR UPDATE`
    // Retrieve current provider state so delayed or duplicated events cannot roll it back.
    const subscriptions = await stripe.subscriptions.list({ customer, status: 'all', limit: 100 })
    const owned = subscriptions.data.filter((item) =>
      item.metadata.budgetTrackerUserId === account.userId && isPlan(item.metadata.plan),
    )
    const refunded = await tx.planSubscription.findMany({
      where: { userId: account.userId, refundedCents: { gt: 0 } }, select: { id: true },
    })
    const started: Stripe.Subscription[] = []
    for (const item of owned) {
      if (item.status === 'incomplete' || item.status === 'incomplete_expired') continue
      // Quem já recebeu o dinheiro de volta não pode continuar com o plano nem ser cobrado.
      const ended = item.status !== 'canceled' && refunded.some(({ id }) => id === item.id)
      const current = ended ? await stripe.subscriptions.cancel(item.id) : item
      await saveSubscription(tx, account.userId, current)
      started.push(current)
    }
    const extras = duplicateSubscriptions(started.map(({ id, status, start_date }) => ({
      id, status, startedAt: new Date(start_date * 1000),
    })))
    if (extras.length) {
      console.error('Assinatura em dobro', { userId: account.userId, extras })
      await tx.planSubscription.updateMany({ where: { id: { in: extras } }, data: { duplicate: true } })
    }
    const marked = await tx.planSubscription.findMany({
      where: { userId: account.userId, duplicate: true }, select: { id: true },
    })
    const wanted = started.filter(({ id }) => !marked.some((item) => item.id === id))
    const subscription = wanted.find((item) => item.status === 'active') ?? wanted[0]
    if (!subscription || !isPlan(subscription.metadata.plan)) return
    const periodEnd = subscription.items.data[0]?.current_period_end
    await tx.billingAccount.update({
      where: { userId: account.userId },
      data: {
        stripeSubscriptionId: subscription.id,
        subscriptionStatus: subscription.status,
        plan: subscription.metadata.plan,
        paidStartedAt: new Date(subscription.start_date * 1000),
        paidThrough: periodEnd ? new Date(periodEnd * 1000) : null,
        cancelAtPeriodEnd: subscription.status === 'active' &&
          (subscription.cancel_at_period_end || subscription.cancel_at !== null),
      },
    })
  }, { timeout: 30_000 })
}

/**
 * Cancela e devolve o que foi pago em dobro. Se a Stripe falhar, lança: o aviso
 * dela é reenviado e a devolução continua de onde parou.
 */
export async function settleDuplicates(customer: string) {
  const pending = await prisma.planSubscription.findMany({
    where: { duplicate: true, refundedAt: null, billing: { stripeCustomerId: customer } },
    select: { id: true, userId: true },
  })
  const stripe = stripeClient()
  for (const { id, userId } of pending) {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "userId" FROM "BillingAccount" WHERE "userId" = ${userId} FOR UPDATE`
      const waiting = await tx.planSubscription.findFirst({ where: { id, refundedAt: null }, select: { id: true } })
      if (!waiting) return
      // Cancela antes, para não renovar enquanto a devolução não sai.
      const current = await stripe.subscriptions.retrieve(id)
      await saveSubscription(tx, userId, current.status === 'canceled' ? current : await stripe.subscriptions.cancel(id))
      const refundedCents = await refundSubscription(stripe, id)
      await tx.planSubscription.update({ where: { id }, data: { refundedAt: new Date(), refundedCents } })
    }, { timeout: 60_000 })
  }
}

/** Ao voltar do pagamento, libera o plano sem esperar o aviso da Stripe. */
export async function confirmPayment(userId: string) {
  const { stripeCustomerId } = await loadBillingAccount(userId)
  if (!stripeCustomerId) return
  await reconcileStripeCustomer(stripeCustomerId)
  await settleDuplicates(stripeCustomerId)
}
