/**
 * Links que abrem o app já com o cadastro de uma transação, como o do toque nas
 * costas do iPhone. Quem não entrou na conta passa pelo login e volta para cá.
 */
const PARAM = 'nova'
const ACTIONS = { gasto: 'expanse', entrada: 'income' } as const

export type QuickType = (typeof ACTIONS)[keyof typeof ACTIONS]

export const quickPath = (type: QuickType) =>
  `/transactions?${PARAM}=${type === 'income' ? 'entrada' : 'gasto'}`

/** O que o endereço pede para abrir e como ele fica sem o pedido. */
export function readQuickLink(href: string) {
  const url = new URL(href)
  const value = url.searchParams.get(PARAM)
  if (value !== 'gasto' && value !== 'entrada') return null
  url.searchParams.delete(PARAM)
  return {
    action: ACTIONS[value],
    path: url.pathname + url.search + url.hash,
  }
}
