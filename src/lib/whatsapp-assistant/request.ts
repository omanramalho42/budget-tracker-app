// Pedido escrito ou falado, sem documento ("almocei e gastei 25 reais").
// É cálculo puro (sem rede nem banco), para poder ser testado.
import { z } from 'zod'
import {
  MAX_INSTALLMENTS,
  isUnusualDate,
  nullable,
  object,
  parseDocumentDate,
  type DocumentAnalysis,
} from './document'
import {
  interpretQuestion,
  questionJsonFields,
  type Question,
} from './question'

export const MAX_REQUEST_LENGTH = 1000

/** O que a pessoa quer. */
export const requestActions = [
  'create', // registrar um gasto ou uma entrada
  'scan', // ler um comprovante, que vem em outra mensagem
  'multiple', // mais de um lançamento na mesma mensagem
  'question', // consultar o que já foi registrado
  'other', // conversa ou pedido que o assistente não atende
] as const

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .transform((text) => text.slice(0, max) || null)
    .nullable()
    .catch(null)

const RequestSchema = z.object({
  action: z.enum(requestActions).catch('other'),
  continuesPrevious: z.boolean().catch(false),
  direction: z.enum(['expanse', 'income']).catch('expanse'),
  amount: z.number().finite().positive().nullable().catch(null),
  date: z.unknown().transform(parseDocumentDate),
  description: nullableText(180),
  category: nullableText(60),
  issuer: nullableText(120),
  paidByCard: z.boolean().catch(false),
  installments: z.number().int().min(1).catch(1),
})

/** Formato que a IA é obrigada a seguir (Structured Outputs). */
export const requestJsonSchema = object({
  action: { type: 'string', enum: [...requestActions] },
  continuesPrevious: {
    type: 'boolean',
    description: 'true se a mensagem completa ou corrige o pedido anterior',
  },
  direction: { type: 'string', enum: ['expanse', 'income'] },
  amount: nullable('number', 'Valor total em reais, ou null se não foi dito'),
  date: nullable('string', 'AAAA-MM-DD, ou null se nenhuma data foi dita'),
  description: nullable('string', 'Curta, ex.: "Almoço", "Uber", "Salário"'),
  category: nullable('string', 'Uma das categorias do usuário, ou null'),
  issuer: nullable('string', 'Banco, conta ou cartão citado, ou null'),
  paidByCard: { type: 'boolean', description: 'true se disse que foi cartão' },
  installments: nullable('integer', 'Número de parcelas, ou null'),
  ...questionJsonFields,
})

export type RequestReading =
  | { action: 'create'; analysis: DocumentAnalysis; continuesPrevious: boolean }
  | { action: 'missing_amount'; continuesPrevious: boolean }
  | { action: 'scan' }
  | { action: 'multiple' }
  | { action: 'question'; question: Question }
  | { action: 'other' }

/** Valida o JSON da IA. `today` é a data atual em AAAA-MM-DD. */
export function interpretRequest(raw: unknown, today: string): RequestReading {
  const parsed = RequestSchema.safeParse(raw)
  if (!parsed.success) return { action: 'other' }
  const { action, continuesPrevious, amount, ...data } = parsed.data
  if (action === 'question') {
    const question = interpretQuestion(raw, today)
    return question ? { action, question } : { action: 'other' }
  }
  if (action !== 'create') return { action }

  const rounded = Math.round((amount ?? 0) * 100) / 100
  if (!rounded) return { action: 'missing_amount', continuesPrevious }

  // sem data dita, o lançamento é de hoje
  const date = data.date ?? today
  const supported = data.installments <= MAX_INSTALLMENTS
  return {
    action: 'create',
    continuesPrevious,
    analysis: {
      kind: 'message',
      direction: data.direction,
      amount: rounded,
      date,
      unusualDate: isUnusualDate(date, today),
      counterparty: null,
      description: data.description ?? '',
      cnpj: null,
      category: data.category,
      paidByCard: data.paidByCard,
      installments: supported ? data.installments : 1,
      ...(!supported && { unsupportedInstallments: data.installments }),
      items: [],
      issuer: data.issuer,
      dueDate: null,
      entries: [],
    },
  }
}

const numberWord =
  '(?:um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|duzentos|trezentos|quatrocentos|quinhentos|seiscentos|setecentos|oitocentos|novecentos|mil)'
const currencyWord = '(?:reais|real|conto|contos|pila|pilas)'
const withCurrency = new RegExp(
  `r\\$\\s*\\d|(?:\\d|\\b${numberWord})\\s*${currencyWord}\\b`,
)
const withVerb = new RegExp(
  `\\b(?:gastei|paguei|comprei|recebi|ganhei|almocei|jantei|lanchei|abasteci|registr\\w+|lanc(?:a|ar|e)|anot\\w+|adicion\\w+|cri(?:a|ar|e))\\b.*(?:\\d|\\b${numberWord}\\b)`,
)
const newTransaction =
  /\b(?:cri(?:a|ar|e)|registr(?:a|ar|e)|lancar|lance|adicion(?:a|ar|e)|nov[ao])\b.*\b(?:transacao|gasto|despesa|entrada|receita|lancamento)\b/

/**
 * Com um lançamento aguardando resposta, separa um pedido novo ("paguei 30 no
 * uber") de uma resposta a ele ("sim", "paguei", "2", o nome de uma conta).
 */
export function looksLikeRequest(text: string | undefined) {
  const normalized = (text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  return [withCurrency, withVerb, newTransaction].some((pattern) =>
    pattern.test(normalized),
  )
}
