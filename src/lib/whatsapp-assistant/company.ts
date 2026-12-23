import 'server-only'
import type { Prisma } from '@prisma/client'
import {
  formatCnpj,
  isValidCnpj,
  suggestCategory,
  type SuggestedCategory,
} from '@/lib/cnpj'
import {
  addCompany,
  findCompany,
  getCompany,
  type CatalogCompany,
} from '@/services/microservice/companies'
import { microserviceEnabled } from '@/services/microservice/request'
import { recordCompanySearch, type SearchOutcome } from '@/lib/company-search'
import { prisma } from '@/lib/prisma'
import type { DocumentAnalysis } from './document'
import type { CompanyAction } from './templates'

/** Partes do rascunho que tratam da empresa. */
export type CompanyContext = {
  company?: CatalogCompany | null
  /** Vale quando a IA não achou uma categoria do usuário para o gasto. */
  suggestedCategory?: SuggestedCategory | null
  companyOffer?: 'pending' | 'saved' | 'declined'
  /** Mensagem com os botões, para saber a qual empresa a resposta se refere. */
  companyOfferSid?: string
}

const OFFER_TTL_MS = 24 * 60 * 60 * 1000

/** Identifica a empresa de uma compra e a categoria do ramo dela. */
export async function companyContextFor(
  userId: string,
  analysis: DocumentAnalysis,
): Promise<CompanyContext> {
  const { cnpj, kind, direction } = analysis
  if (
    !microserviceEnabled() ||
    !cnpj ||
    !isValidCnpj(cnpj) ||
    direction !== 'expanse' ||
    (kind !== 'receipt' && kind !== 'invoice')
  )
    return {}

  // sem o ramo, ainda dá para oferecer o cadastro pelo nome lido no cupom
  let outcome: SearchOutcome = 'unavailable'
  const found = await getCompany(cnpj)
    .then((company) => {
      outcome = company ? 'found' : 'not_found'
      return company
    })
    .catch(() => {
      console.error('Falha ao consultar o serviço de empresas')
      return null
    })
  const name = analysis.counterparty || found?.name || found?.legalName
  const company: CatalogCompany | null = name
    ? {
        cnpj,
        name,
        legalName: found?.legalName ?? null,
        cnae: found?.cnae ?? null,
        activity: found?.activity ?? null,
        city: found?.city ?? null,
        state: found?.state ?? null,
        status: found?.status ?? null,
        statusSince: found?.statusSince ?? null,
        checkedAt: found?.checkedAt ?? null,
      }
    : null
  if (analysis.category) {
    await recordCompanySearch({ userId, cnpj, outcome })
    return { company }
  }

  const categories = await prisma.category.findMany({
    where: { userId, type: 'expanse' },
    select: { name: true, icon: true },
    orderBy: { createdAt: 'asc' },
  })
  const suggestedCategory = suggestCategory(company?.cnae ?? null, categories)
  await recordCompanySearch({
    userId,
    cnpj,
    outcome,
    suggestedCategory: suggestedCategory?.name,
  })
  return { company, suggestedCategory }
}

/**
 * Pergunta se a empresa do gasto confirmado deve ir para o catálogo. Devolve
 * null se ela já estiver lá ou se o usuário já tiver recusado.
 */
export async function offerCompany(userId: string, context: CompanyContext) {
  const { company } = context
  if (!company) return null
  const [saved, declined] = await Promise.all([
    findCompany(userId, company.cnpj),
    prisma.whatsAppDraft.findFirst({
      where: {
        userId,
        AND: [
          { data: { path: ['companyOffer'], equals: 'declined' } },
          { data: { path: ['company', 'cnpj'], equals: company.cnpj } },
        ],
      },
      select: { id: true },
    }),
  ])
  if (saved || declined) return null
  return [
    `🏪 *${company.name}* ainda não está no seu catálogo de empresas.`,
    `CNPJ ${formatCnpj(company.cnpj)}`,
    ...(company.activity ? [`Ramo: ${company.activity}`] : []),
    'Quer cadastrar para comparar os preços dela com as outras lojas do catálogo?',
  ].join('\n')
}

/** Abre a oferta. Só depois do envio: ninguém aceita o que não recebeu. */
export async function openCompanyOffer(draftId: string, sid: string) {
  const draft = await prisma.whatsAppDraft.findUnique({
    where: { id: draftId },
  })
  if (!draft) return
  const context = draft.data as CompanyContext
  if (context.companyOffer) return
  await prisma.whatsAppDraft.updateMany({
    where: { id: draftId, updatedAt: draft.updatedAt },
    data: {
      data: {
        ...context,
        companyOffer: 'pending',
        companyOfferSid: sid,
      } as unknown as Prisma.InputJsonValue,
    },
  })
}

/** Aplica a resposta à oferta. Devolve null se não houver oferta em aberto. */
export async function answerCompanyOffer(
  userId: string,
  action: CompanyAction,
  repliedSid: string | undefined,
) {
  // o botão diz a qual oferta responde. Sem achá-la, não vale para outra
  const draft = await prisma.whatsAppDraft.findFirst({
    where: repliedSid
      ? { userId, data: { path: ['companyOfferSid'], equals: repliedSid } }
      : {
          userId,
          status: 'confirmed',
          updatedAt: { gt: new Date(Date.now() - OFFER_TTL_MS) },
          data: { path: ['companyOffer'], equals: 'pending' },
        },
    orderBy: { createdAt: 'desc' },
  })
  const context = draft?.data as CompanyContext | undefined
  const company = context?.company
  if (!draft || !company) return null
  // resposta repetida: não recria uma empresa que já foi removida no app
  if (context.companyOffer === 'saved')
    return `Você já cadastrou ${company.name}. Para ver ou remover, abra Gerenciar > Empresas no app.`

  // recusada continua recusada, mesmo se o botão antigo for tocado depois
  if (context.companyOffer !== 'pending')
    return `Você já respondeu sobre ${company.name}. Para cadastrar, abra Gerenciar > Empresas no app.`

  // só uma das respostas vale: a primeira a mudar o rascunho
  const { count } = await prisma.whatsAppDraft.updateMany({
    where: { id: draft.id, updatedAt: draft.updatedAt },
    data: {
      data: {
        ...context,
        companyOffer: action === 'save_company' ? 'saved' : 'declined',
      } as unknown as Prisma.InputJsonValue,
    },
  })
  if (!count)
    return `Já recebi uma resposta sobre ${company.name}. Confira em Gerenciar > Empresas no app.`
  if (action === 'save_company') {
    try {
      await addCompany(userId, company.cnpj, company.name)
    } catch {
      console.error('Falha ao cadastrar a empresa no serviço de empresas')
      // o catálogo fica em outro banco: reabre a oferta para tentar de novo
      await prisma.whatsAppDraft.update({
        where: { id: draft.id },
        data: { data: draft.data as Prisma.InputJsonValue },
      })
      return `Não consegui cadastrar ${company.name} agora. O gasto continua registrado. Responda “cadastrar empresa” para tentar de novo.`
    }
  }
  return action === 'save_company'
    ? `🏪 ${company.name} está no seu catálogo. Veja em Gerenciar > Empresas no app.`
    : `Tudo bem, não vou cadastrar ${company.name}. O gasto continua registrado.`
}
