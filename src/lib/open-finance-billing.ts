import 'server-only'

import { loadBillingAccount } from '@/lib/billing-access'
import { prisma } from '@/lib/prisma'
import { billingAppUrl, stripeClient } from '@/lib/stripe-billing'

export function openFinanceBillingConfigured() {
  return Boolean(
    process.env.STRIPE_PRICE_OPEN_FINANCE && process.env.STRIPE_SECRET_KEY,
  )
}

const monthlyPrice = () => process.env.STRIPE_PRICE_OPEN_FINANCE?.trim()
const returnUrl = () => new URL('/open-finance', billingAppUrl()).href

export async function openFinanceBilling(userId: string) {
  const account = await prisma.billingAccount.findUnique({
    where: { userId },
    select: { openFinanceCustomerId: true },
  })
  const customer = account?.openFinanceCustomerId
  const price = monthlyPrice()
  if (!customer || !price || !openFinanceBillingConfigured())
    return { customer, active: false }

  const subscriptions = await stripeClient().subscriptions.list({
    customer,
    status: 'active',
    expand: ['data.latest_invoice'],
  })
  const now = Date.now() / 1000
  const active = subscriptions.data.some(
    (subscription) =>
      !subscription.pause_collection &&
      typeof subscription.latest_invoice === 'object' &&
      subscription.latest_invoice?.status === 'paid' &&
      subscription.items.data.some(
        (item) => item.price.id === price && item.current_period_end > now,
      ),
  )
  return { customer, active }
}

export async function openFinanceCheckout(userId: string) {
  const priceId = monthlyPrice()
  if (!priceId) throw new Error('Preço de Open Finance indisponível')
  const stripe = stripeClient()
  const price = await stripe.prices.retrieve(priceId)
  if (
    !price.active ||
    price.currency !== 'brl' ||
    price.unit_amount !== 1290 ||
    price.recurring?.interval !== 'month' ||
    price.recurring.interval_count !== 1 ||
    price.recurring.usage_type !== 'licensed'
  )
    throw new Error('Preço de Open Finance inválido')

  await loadBillingAccount(userId)
  return prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT "userId" FROM "BillingAccount" WHERE "userId" = ${userId} FOR UPDATE`
      const account = await tx.billingAccount.findUniqueOrThrow({
        where: { userId },
        include: { user: { select: { email: true } } },
      })
      let customer = account.openFinanceCustomerId
      if (!customer) {
        const created = await stripe.customers.create(
          {
            email: account.user.email,
            metadata: { budgetTrackerUserId: userId, product: 'open-finance' },
          },
          { idempotencyKey: 'budget-tracker-open-finance-' + userId },
        )
        customer = created.id
        await tx.billingAccount.update({
          where: { userId },
          data: { openFinanceCustomerId: customer },
        })
      }
      const sessions = await stripe.checkout.sessions.list({
        customer,
        status: 'open',
      })
      const subscriptions = await stripe.subscriptions.list({
        customer,
        status: 'all',
      })
      if (
        subscriptions.data.some(
          ({ status }) =>
            status !== 'canceled' && status !== 'incomplete_expired',
        )
      )
        return openFinancePortal(customer)
      const existing = sessions.data.find(
        ({ url, metadata }) => url && metadata?.priceId === priceId,
      )
      if (existing?.url) return existing.url
      for (const session of sessions.data)
        await stripe.checkout.sessions.expire(session.id)
      const checkout = await stripe.checkout.sessions.create({
        customer,
        mode: 'subscription',
        line_items: [{ price: priceId, quantity: 1 }],
        success_url: returnUrl(),
        cancel_url: returnUrl(),
        metadata: { priceId },
      })
      if (!checkout.url)
        throw new Error('Checkout de Open Finance indisponível')
      return checkout.url
    },
    { timeout: 35000 },
  )
}

export async function openFinancePortal(customer: string) {
  const portal = await stripeClient().billingPortal.sessions.create({
    customer,
    return_url: returnUrl(),
    ...(process.env.STRIPE_OPEN_FINANCE_PORTAL_CONFIGURATION
      ? { configuration: process.env.STRIPE_OPEN_FINANCE_PORTAL_CONFIGURATION }
      : {}),
  })
  return portal.url
}
