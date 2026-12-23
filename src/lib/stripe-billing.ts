import 'server-only'
import Stripe from 'stripe'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { loadBillingAccount } from '@/lib/billing-access'
import { plans, planPrice, refundDeadline, type BillingInterval, type PaidPlan } from '@/lib/plan-catalog'
import { currentOffers, type PlanOffers } from '@/lib/stripe-prices'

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

export async function openCheckout(userId: string, plan: PaidPlan, months: BillingInterval) {
  if (!process.env.STRIPE_WEBHOOK_SECRET) throw new Error('Webhook da Stripe não configurado.')
  const stripe = stripeClient()
  const returnUrl = billingAppUrl()
  const offer = (await planOffers(plan))[months]
  if (!offer) throw new Error('O plano não tem preço para este período.')
  const { amount: price, priceId } = offer
  await loadBillingAccount(userId)
  const checkoutUrl = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "userId" FROM "BillingAccount" WHERE "userId" = ${userId} FOR UPDATE`
    const account = await tx.billingAccount.findUniqueOrThrow({
      where: { userId }, include: { user: { select: { email: true } } },
    })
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
      url && metadata?.plan === plan && metadata.months === String(months) && metadata.price === String(price) && (metadata.priceId ?? '') === (priceId ?? ''),
    )
    if (matching?.url) return matching.url
    for (const session of sessions.data) await stripe.checkout.sessions.expire(session.id)
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer,
      success_url: returnUrl + '?pagamento=confirmando',
      cancel_url: returnUrl,
      metadata: { plan, months: String(months), price: String(price), ...(priceId ? { priceId } : {}) },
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
        await stripe.refunds.create({ ...source, reason: 'requested_by_customer' })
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
    where: { userId, refundedAt: { not: null }, NOT: { id: currentSubscription ?? '' } },
    select: { id: true },
  })
  return other !== null
}

/**
 * Nos primeiros 7 dias da primeira vez, devolve tudo e encerra na hora; fora
 * disso, só deixa de renovar. `refund` é o que a pessoa confirmou na tela: se
 * isso não vale mais, nada muda e a resposta é false.
 */
export async function cancelPlan(userId: string, refund: boolean) {
  const stripe = stripeClient()
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "userId" FROM "BillingAccount" WHERE "userId" = ${userId} FOR UPDATE`
    const account = await tx.billingAccount.findUniqueOrThrow({ where: { userId } })
    if (!account.stripeCustomerId || !account.stripeSubscriptionId) throw new Error('Assinatura não encontrada.')
    const customer = account.stripeCustomerId
    const subscription = await stripe.subscriptions.retrieve(account.stripeSubscriptionId)
    // Já cancelada em outra aba: basta atualizar a conta.
    if (subscription.status === 'canceled') return { customer }
    const refundable = new Date() < refundDeadline(new Date(subscription.start_date * 1000)) &&
      !(await usedRefund(userId, subscription.id, tx))
    if (refundable !== refund) return null
    if (!refund) {
      await stripe.subscriptions.update(subscription.id, { cancel_at_period_end: true })
      return { customer }
    }
    // O reembolso vem antes: se ele falhar, a pessoa ainda tem o plano e pode repetir.
    const refundedCents = await refundSubscription(stripe, subscription.id)
    await saveSubscription(tx, userId, subscription)
    await tx.planSubscription.update({
      where: { id: subscription.id },
      data: { refundedAt: new Date(), refundedCents },
    })
    // Se só o encerramento falhar, o reembolso continua registrado.
    const failure = await stripe.subscriptions.cancel(subscription.id).then(() => null, (error: unknown) => ({ error }))
    return { customer, failure }
  }, { timeout: 60_000 })
  if (!result) return false
  if (result.failure) throw result.failure.error
  await reconcileStripeCustomer(result.customer)
  return true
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
    const started = owned.filter(({ status }) => status !== 'incomplete' && status !== 'incomplete_expired')
    for (const item of started) await saveSubscription(tx, account.userId, item)
    const subscription = started.find((item) => item.status === 'active') ?? started[0]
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
