// Divisão de contas em centavos inteiros: a soma das partes sempre fecha com o
// total. É cálculo puro, para poder ser testado.

/** Partes iguais; os centavos que sobram vão um a um para as primeiras. */
export function splitEqually(totalCents: number, people: number) {
  const base = Math.floor(totalCents / people)
  const extra = totalCents - base * people
  return Array.from({ length: people }, (_, index) =>
    index < extra ? base + 1 : base,
  )
}

export const SHARE_STATUSES = [
  'pending',
  'claimed',
  'settled',
  'declined',
] as const
export type ShareStatus = (typeof SHARE_STATUSES)[number]

/** Ainda há dinheiro para passar de uma pessoa para a outra. */
export const isOpen = (status: string) =>
  status === 'pending' || status === 'claimed'

type BillLike = {
  mine: boolean
  currency: string
  owner: { id: string }
  shares: { personId: string | null; cents: number; status: string }[]
}

/**
 * Saldo em aberto com cada pessoa, por moeda. Positivo: ela me deve; negativo:
 * eu devo a ela. A chave vazia junta quem não tem conta no app.
 */
export function openBalances(bills: BillLike[], me: string) {
  const people = new Map<string, Map<string, number>>()
  const add = (person: string, currency: string, cents: number) => {
    const balance = people.get(person) ?? new Map<string, number>()
    balance.set(currency, (balance.get(currency) ?? 0) + cents)
    people.set(person, balance)
  }
  for (const { mine, currency, owner, shares } of bills)
    for (const { personId, cents, status } of shares) {
      if (!isOpen(status)) continue
      if (mine) add(personId ?? '', currency, cents)
      else if (personId === me) add(owner.id, currency, -cents)
    }
  return people
}

/** Total a receber e a pagar, por moeda, sem descontar um do outro. */
export function openTotals(bills: BillLike[], me: string) {
  const receive = new Map<string, number>()
  const pay = new Map<string, number>()
  for (const { mine, currency, shares } of bills)
    for (const { personId, cents, status } of shares) {
      if (!isOpen(status) || (!mine && personId !== me)) continue
      const side = mine ? receive : pay
      side.set(currency, (side.get(currency) ?? 0) + cents)
    }
  return { receive, pay }
}
