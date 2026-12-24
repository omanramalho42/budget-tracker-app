import { reconcileStripeCustomer, settleDuplicates, stripeClient } from '@/lib/stripe-billing'
import type Stripe from 'stripe'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret || !process.env.STRIPE_SECRET_KEY) {
    return new Response('Stripe indisponível.', { status: 503 })
  }
  const signature = request.headers.get('stripe-signature')
  if (!signature) return new Response('Assinatura ausente.', { status: 400 })
  let event: Stripe.Event
  try {
    event = stripeClient().webhooks.constructEvent(await request.text(), signature, secret)
  } catch {
    return new Response('Assinatura inválida.', { status: 400 })
  }
  if (
    event.type === 'checkout.session.completed' ||
    event.type === 'customer.subscription.created' ||
    event.type === 'customer.subscription.updated' ||
    event.type === 'customer.subscription.deleted' ||
    event.type === 'customer.subscription.paused' ||
    event.type === 'customer.subscription.resumed' ||
    event.type === 'invoice.paid' ||
    event.type === 'invoice.payment_failed'
  ) {
    const value = event.data.object.customer
    const customer = typeof value === 'string' ? value : value?.id
    if (customer) {
      await reconcileStripeCustomer(customer)
      await settleDuplicates(customer)
    }
  }
  return new Response(null, { status: 204 })
}
