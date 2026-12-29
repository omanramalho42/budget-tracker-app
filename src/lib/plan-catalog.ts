export const plans = {
  PREMIUM: { label: 'Premium', credits: 100, prices: { 1: 1499, 3: 2450, 12: 9900 } },
  DELUXE: { label: 'Deluxe', credits: 500, prices: { 1: 2450, 3: 3499, 12: 13500 } },
} as const

export type PaidPlan = keyof typeof plans
export const intervals = [1, 3, 12] as const
export type BillingInterval = (typeof intervals)[number]
export const trialCredits = 50
export const trialDays = 14
export const refundDays = 7
/** Oferta de quem termina o diagnóstico: desconto só no primeiro pagamento. */
export const offerPercent = 20
export const offerMinutes = 90

/** Primeiro pagamento com a oferta, em centavos, arredondado como na Stripe. */
export const offerPrice = (amount: number) =>
  amount - Math.round((amount * offerPercent) / 100)

/** Até quando cancelar devolve o valor pago, contando do início da assinatura. */
export function refundDeadline(startedAt: Date) {
  return new Date(startedAt.getTime() + refundDays * 86_400_000)
}

// Estimates in BRL cents. Keep the budget configurable using observed provider costs.
const stripeFixedFee = 39
const stripeFeeRate = 0.0469
const operatingCosts = {
  costPerCredit: pricingValue(process.env.BILLING_CREDIT_COST_CENTS, 1),
  monthlyServiceCost: pricingValue(process.env.BILLING_MONTHLY_COST_CENTS, 100),
  targetMargin: pricingValue(process.env.BILLING_TARGET_MARGIN, 0.65, 0.9),
}

function pricingValue(value: string | undefined, fallback: number, max = 10000) {
  const configured = Number(value)
  return value && Number.isFinite(configured) && configured > 0 && configured <= max ? configured : fallback
}

export function planPrice(plan: PaidPlan, months: BillingInterval, assumptions = operatingCosts) {
  const { costPerCredit, monthlyServiceCost, targetMargin } = assumptions
  const product = plans[plan]
  const costs = (product.credits * costPerCredit + monthlyServiceCost) * months
  const floor = (costs + stripeFixedFee) / (1 - stripeFeeRate - targetMargin)
  return Math.max(product.prices[months], Math.ceil(floor / 50) * 50)
}

export const featureCredits = {
  scan: 5,
  invoicePage: 5,
  savings: 3,
  chat: 1,
  goalQuestions: 1,
  /** Plano de um objetivo, com preços pesquisados na web. */
  goalPlan: 20,
  /** Mensagem de áudio no chat: a resposta e a transcrição. */
  chatAudio: 2,
  whatsappText: 12,
  whatsappAudio: 17,
  whatsappReceipt: 20,
  // As ligações custam cerca de US$ 0,12 por minuto (Twilio e OpenAI). Com o
  // dólar a R$ 5,68 em 24/12/2026, são uns 68 créditos de 1 centavo por minuto.
  // Só cobra se a pessoa atender.
  /** Aviso curto, de cerca de 1 minuto. */
  reminderCall: 70,
  /** Conversa do dia, marcada ou pedida no app: costuma usar os 2 minutos. */
  dayCall: 140,
} as const

export function creditMonth(anchor: Date, offset: number) {
  const first = new Date(anchor)
  first.setUTCDate(1)
  first.setUTCMonth(first.getUTCMonth() + offset)
  const last = new Date(first)
  last.setUTCMonth(last.getUTCMonth() + 1, 0)
  first.setUTCDate(Math.min(anchor.getUTCDate(), last.getUTCDate()))
  return first
}

export function paidCreditWindow(anchor: Date, now: Date) {
  let offset = Math.max(0, 12 * (now.getUTCFullYear() - anchor.getUTCFullYear()) +
    now.getUTCMonth() - anchor.getUTCMonth())
  if (creditMonth(anchor, offset) > now && offset > 0) offset--
  return { start: creditMonth(anchor, offset), end: creditMonth(anchor, offset + 1) }
}
