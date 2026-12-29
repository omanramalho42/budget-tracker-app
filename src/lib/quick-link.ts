/**
 * Lançamento rápido: uma tela só com o essencial, aberta por fora do app, como
 * pelos toques atrás do celular. Quem não entrou na conta passa pelo login e
 * volta para cá.
 */
export const QUICK_PATH = '/rapido'
const PARAM = 'nova'

export type QuickType = 'expanse' | 'income'

export const quickPath = (type: QuickType) =>
  `${QUICK_PATH}?${PARAM}=${type === 'income' ? 'entrada' : 'gasto'}`

export const readQuickType = (value: unknown): QuickType =>
  value === 'entrada' ? 'income' : 'expanse'

type AccountLike = { id: string; isDefault: boolean }

/**
 * A conta que já vem marcada: a principal ou a única. Com várias e nenhuma
 * principal, devolve null e a pessoa escolhe.
 */
export const startingAccount = (accounts: AccountLike[]) =>
  accounts.find(({ isDefault }) => isDefault)?.id ??
  (accounts.length === 1 ? accounts[0].id : null)

/** Sem conta principal, a primeira escolhida passa a ser. */
export const needsMain = (accounts: AccountLike[]) =>
  accounts.length > 0 && !accounts.some(({ isDefault }) => isDefault)

// O Android abre um app com os toques, e não um link. Neste aparelho, a pessoa
// pode pedir que o app instalado já abra no lançamento rápido.
const OPEN_KEY = '@quick-entry-on-open'
const STARTED_KEY = '@quick-entry-started'
/** Voltar logo de outro app, como para copiar um valor, não troca de tela. */
export const AWAY_MS = 30_000

export function opensQuick() {
  try {
    return localStorage.getItem(OPEN_KEY) === '1'
  } catch {
    return false
  }
}

export function setOpensQuick(on: boolean) {
  try {
    if (on) localStorage.setItem(OPEN_KEY, '1')
    else localStorage.removeItem(OPEN_KEY)
    return true
  } catch {
    return false
  }
}

/** Se esta é a primeira tela desde que o app foi aberto. */
export function firstScreen() {
  try {
    if (sessionStorage.getItem(STARTED_KEY)) return false
    sessionStorage.setItem(STARTED_KEY, '1')
    return true
  } catch {
    return false
  }
}
