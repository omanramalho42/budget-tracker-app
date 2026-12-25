// "Paguei", "paguei a luz" ou "paguei luz 142,50", em resposta a um lembrete. É
// cálculo puro (sem rede nem banco), para poder ser testado.
import { plain } from '@/lib/lead-gifts'

const VERB =
  /^(?:(?:ja )?(?:paguei|pago)|(?:i )?(?:have )?(?:already )?paid|(?:ya )?(?:pague|pagado))\b ?/
const ARTICLES =
  /^(?:(?:a|o|as|os|the|la|el|los|las|my|mi|minha|meu) )?(?:conta d[aeo] )?/
const AMOUNT =
  /\s(?:r\$\s*|\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?:\s*reais)?[\s.!]*$/i

/** Começa como quem conta que pagou algo. */
export const startsPaid = (text: string | undefined) => VERB.test(plain(text))

const nameOf = (value: string) => plain(value).replace(ARTICLES, '')

/** Milhar com ponto e centavos com vírgula, ou centavos com ponto. */
const toAmount = (value: string) =>
  Number(
    /^\d{1,3}(\.\d{3})+/.test(value)
      ? value.replace(/\./g, '').replace(',', '.')
      : value.replace(',', '.'),
  )

/**
 * O que a mensagem diz sobre as contas de `titles`, ou nulo se ela é outra
 * coisa. Sem o nome de uma conta, `index` é nulo.
 */
export function readPaid(
  text: string | undefined,
  titles: string[],
): { index: number | null; amount: number | null } | null {
  if (!text || !startsPaid(text)) return null
  const said = plain(text)
  const names = titles.map(nameOf)
  const find = (value: string) => {
    const name = nameOf(value.replace(VERB, ''))
    return name ? names.indexOf(name) : -1
  }
  if (!said.replace(VERB, '')) return { index: null, amount: null }
  // o nome inteiro vem antes: em "Parcela 3", o 3 não é o valor
  const whole = find(said)
  if (whole >= 0) return { index: whole, amount: null }
  const [, written] = AMOUNT.exec(text) ?? []
  const amount = written ? toAmount(written) : 0
  const index = amount ? find(plain(text.replace(AMOUNT, ''))) : -1
  return index >= 0 ? { index, amount } : null
}
