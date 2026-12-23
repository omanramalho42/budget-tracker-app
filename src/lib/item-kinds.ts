// Tipos de gasto da tela Economizar. Vale para o servidor e para o navegador.
import { z } from 'zod'

export const itemKinds = ['recurring', 'service', 'one_off'] as const
export type ItemKind = (typeof itemKinds)[number]

/** Tipo desconhecido vira null: o serviço de preços deduz pelo nome. */
export const itemKindSchema = z.enum(itemKinds).nullable().catch(null)
export const itemDetailSchema = z
  .string()
  .trim()
  .transform((value) => value.slice(0, 120) || null)
  .nullable()
  .catch(null)

export const itemKindLabels: Record<ItemKind, string> = {
  recurring: 'Compra recorrente',
  service: 'Serviço',
  one_off: 'Compra avulsa',
}

/** Instruções para a IA que lê cupons e notas. */
export const itemKindPrompt = `- "kind" de cada item: "service" para mão de obra e serviços (troca de óleo, corte de cabelo, conserto, consulta); "one_off" para o que se compra de vez em quando (abajur, móvel, eletrônico, roupa, peça de carro); "recurring" para o que se compra com frequência (alimento, bebida, limpeza, higiene, remédio, combustível, refeição). Em uma oficina, a peça é "one_off" e a mão de obra é "service".
- "detail" de cada item: só em "service", o que muda o preço e está escrito no documento, como marca e modelo do carro ou do aparelho. Senão, null. Nunca placa, chassi, nome, telefone ou documento de alguém.`

// placas antigas e do Mercosul: ABC-1234 e ABC1D23. "XEI 2015" é versão e ano
const plate =
  /\b(?![A-Z]{3}\s(?:19|20)\d{2}\b)[A-Z]{3}[-\s]?\d[A-Z0-9]\d{2}\b/gi
export const withoutPlates = (value: string) =>
  value.replace(plate, ' ').replace(/\s+/g, ' ').trim()
