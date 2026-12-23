import 'server-only'
import { prisma } from '@/lib/prisma'

// Registro das consultas, para o painel de admin. Nunca falha: a consulta do
// usuário não pode parar por causa dele.

export type SearchOutcome = 'found' | 'not_found' | 'unavailable'

const MAX_PAIRS = 20

export async function recordCompanySearch(data: {
  userId: string
  cnpj: string
  outcome: SearchOutcome
  suggestedCategory?: string
}) {
  try {
    await prisma.companySearch.create({ data: { ...data, kind: 'company' } })
  } catch {
    console.error('Falha ao registrar a consulta de empresa')
  }
}

export async function recordPriceSearch({
  kind,
  failed,
  pairs,
  ...data
}: {
  userId: string
  /** Comparação do cupom, busca por produto ou plano de compra. */
  kind: 'prices' | 'search' | 'basket'
  cnpj?: string
  failed: boolean
  asked: number
  matched: number
  pairs: { asked: string; matched: string | null }[]
}) {
  try {
    await prisma.companySearch.create({
      data: {
        ...data,
        kind,
        outcome: failed
          ? 'unavailable'
          : data.matched
            ? 'found'
            : 'not_found',
        pairs: failed ? [] : pairs.slice(0, MAX_PAIRS),
      },
    })
  } catch {
    console.error('Falha ao registrar a busca de preços')
  }
}

/** Marca se a última sugestão para a empresa foi a categoria do gasto. */
export async function recordCategoryChoice(
  userId: string,
  cnpj: string,
  category: string,
) {
  try {
    const search = await prisma.companySearch.findFirst({
      where: { userId, cnpj, kind: 'company' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, suggestedCategory: true, accepted: true },
    })
    if (!search?.suggestedCategory || search.accepted !== null) return
    await prisma.companySearch.update({
      where: { id: search.id },
      data: { accepted: search.suggestedCategory === category },
    })
  } catch {
    console.error('Falha ao registrar a categoria escolhida')
  }
}
