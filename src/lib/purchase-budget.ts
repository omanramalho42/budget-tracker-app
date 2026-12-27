// Contas do agente de compras. É cálculo puro (sem rede nem banco), para poder
// ser testado e usado na tela. As datas são dias, em meia-noite UTC.

export const toCents = (value: number) => Math.round(value * 100)
const fromCents = (cents: number) => cents / 100

/** O que entra no teto. Null: a pessoa não informou ou não cadastrou. */
export type BudgetInputs = {
  /** Saldo das contas; null se não há nenhuma conta cadastrada. */
  cash: number | null
  /** O que os cartões vão cobrar na próxima fatura. */
  invoice: number
  /** Contas a pagar que ainda vencem neste mês. */
  bills: number
  /** Guardado no cofrinho: continua na conta, mas já tem destino. */
  reserved: number
  /** O que falta do limite mensal da categoria; negativo se já passou. */
  categoryLeft: number | null
  /** Teto dito pela pessoa para esta compra. */
  budget: number | null
}

export type LimitedBy = 'cash' | 'category' | 'budget'

/**
 * Quanto dá para gastar sem mexer em conta, reserva ou limite: o menor dos
 * tetos conhecidos. Null se nenhum é conhecido.
 */
export function safeSpend(inputs: BudgetInputs): {
  free: number | null
  limit: number | null
  limitedBy: LimitedBy | null
} {
  const { cash, invoice, bills, reserved, categoryLeft, budget } = inputs
  const free =
    cash === null
      ? null
      : toCents(cash) - toCents(invoice) - toCents(bills) - toCents(reserved)
  const ceilings: [LimitedBy, number | null][] = [
    ['category', categoryLeft === null ? null : toCents(categoryLeft)],
    ['cash', free],
    ['budget', budget === null ? null : toCents(budget)],
  ]
  let limit: number | null = null
  let limitedBy: LimitedBy | null = null
  for (const [name, cents] of ceilings)
    if (cents !== null && (limit === null || cents < limit)) {
      limit = cents
      limitedBy = name
    }
  return {
    free: free === null ? null : fromCents(free),
    limit: limit === null ? null : fromCents(Math.max(0, limit)),
    limitedBy,
  }
}

export type PricedItem = { price: number; shippingCost: number | null }

/** Preço mais frete, em centavos. Frete desconhecido entra como zero. */
export const itemCents = ({ price, shippingCost }: PricedItem) =>
  toCents(price) + toCents(shippingCost ?? 0)

/** Total do que foi escolhido e quanto sobra (ou falta) do teto. */
export function bundleTotals(
  items: (PricedItem & { status: string })[],
  limit: number | null,
) {
  const selected = items.filter(({ status }) => status === 'SELECTED')
  const total = selected.reduce((sum, item) => sum + itemCents(item), 0)
  const left = limit === null ? null : toCents(limit) - total
  return {
    count: selected.length,
    items: fromCents(selected.reduce((s, i) => s + toCents(i.price), 0)),
    shipping: fromCents(
      selected.reduce((s, i) => s + toCents(i.shippingCost ?? 0), 0),
    ),
    /** Algum item escolhido está sem o frete, então o total pode subir. */
    missingShipping: selected.some(({ shippingCost }) => shippingCost === null),
    total: fromCents(total),
    left: left === null ? null : fromCents(left),
    over: left !== null && left < 0,
  }
}

export type DeliveryStatus = 'onTime' | 'late' | 'unknown' | 'none'

/** Se a entrega cabe no prazo; `none` quando a pessoa não deu um. */
export function deliveryStatus(
  estimatedDeliveryAt: Date | null,
  deadline: Date | null,
): DeliveryStatus {
  if (!deadline) return 'none'
  if (!estimatedDeliveryAt) return 'unknown'
  return estimatedDeliveryAt <= deadline ? 'onTime' : 'late'
}

const DELIVERY_ORDER: Record<DeliveryStatus, number> = {
  onTime: 0,
  none: 0,
  unknown: 1,
  late: 2,
}

/**
 * Ordena as opções de um item: primeiro as que chegam no prazo, depois as sem
 * previsão, e a mais barata com o frete em cada grupo.
 */
export function rankOffers<
  T extends PricedItem & { estimatedDeliveryAt: Date | null },
>(offers: T[], deadline: Date | null): T[] {
  const order = (offer: T) =>
    DELIVERY_ORDER[deliveryStatus(offer.estimatedDeliveryAt, deadline)]
  return [...offers].sort(
    (a, b) => order(a) - order(b) || itemCents(a) - itemCents(b),
  )
}

/**
 * A sugestão do Monny para cada item: a primeira do ranking que chega no prazo e
 * cabe no que resta do teto, com `price + shipping <= restante`. Sem previsão de
 * entrega não dá para prometer o prazo, e sem o frete não dá para prometer o
 * teto. `chosen` é o que a pessoa já escolheu no item. Null quando nenhuma serve.
 */
export function primaryPicks<
  T extends PricedItem & { estimatedDeliveryAt: Date | null },
>(
  slots: { offers: T[]; chosen: PricedItem | null }[],
  { deadline, limit }: { deadline: Date | null; limit: number | null },
): (T | null)[] {
  const cost = (item: PricedItem | null) => (item ? itemCents(item) : 0)
  let left =
    limit === null
      ? Infinity
      : slots.reduce((rest, { chosen }) => rest - cost(chosen), toCents(limit))
  return slots.map(({ offers, chosen }) => {
    // trocar a escolha do item devolve o que ela custa
    const available = left + cost(chosen)
    const pick = rankOffers(offers, deadline).find(
      (offer) =>
        ['onTime', 'none'].includes(
          deliveryStatus(offer.estimatedDeliveryAt, deadline),
        ) &&
        (limit === null ||
          (offer.shippingCost !== null && itemCents(offer) <= available)),
    )
    if (pick && !chosen) left -= itemCents(pick)
    return pick ?? null
  })
}
