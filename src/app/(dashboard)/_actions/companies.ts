'use server'

import { getTranslations } from 'next-intl/server'
import { currentUser } from '@clerk/nextjs/server'

import {
  isValidCnpj,
  normalizeCnpj,
  suggestCategory,
  type SuggestedCategory,
} from '@/lib/cnpj'
import { quoteProducts } from '@/lib/company-prices'
import { recordCompanySearch } from '@/lib/company-search'
import { prisma } from '@/lib/prisma'
import * as catalog from '@/services/microservice/companies'
import { getPriceConsent } from '@/services/microservice/prices'
import { microserviceEnabled } from '@/services/microservice/request'

async function getUserId() {
  const t = await getTranslations('CompanyErrors')
  const user = await currentUser()
  if (!user) throw new Error(t('pleaseSignIn'))
  const userDb = await prisma.user.findUnique({
    where: { clerkUserId: user.id },
    select: { id: true },
  })
  if (!userDb) throw new Error('User not found')
  return userDb.id
}

export async function ListCompanies() {
  const userId = await getUserId()
  if (!microserviceEnabled()) return { enabled: false, companies: [] }
  return { enabled: true, companies: await catalog.listCompanies(userId) }
}

/** Se a pessoa autorizou compartilhar preços. Só consulta, não envia nada. */
export async function GetPriceSharing() {
  const userId = await getUserId()
  if (!microserviceEnabled()) return false
  return (await getPriceConsent(userId)).enabled
}

export type LookupCompanyResult =
  | { result: 'disabled' | 'invalid' | 'not_found' | 'unavailable' }
  | {
      result: 'found'
      company: catalog.CompanyData
      /** Se já está no catálogo do usuário. */
      saved: boolean
      suggestion: SuggestedCategory | null
    }
  | {
      /** A consulta não trouxe a empresa, mas o usuário já a usou antes. */
      result: 'known'
      reason: 'not_found' | 'unavailable'
      name: string
      saved: boolean
      suggestion: SuggestedCategory | null
    }

// menor que o limite do formulário, para sobrar tempo de responder com o que o
// usuário já usou
const LOOKUP_TIMEOUT_MS = 6_500

/** Nome e categoria da última transação do usuário com esse CNPJ. */
async function lastPurchase(
  userId: string,
  cnpj: string,
  type: 'income' | 'expanse',
) {
  const last = await prisma.transaction.findFirst({
    where: {
      userId,
      type,
      isActive: true,
      sourceApp: 'receipt',
      sourceRefId: cnpj,
      sourceRefLabel: { not: null },
    },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    select: {
      sourceRefLabel: true,
      category: { select: { name: true, icon: true } },
    },
  })
  return last && { name: last.sourceRefLabel?.trim(), category: last.category }
}

/** Confere o CNPJ na Receita e sugere a categoria pelo ramo da empresa. */
export async function LookupCompany(
  input: string,
  type: 'income' | 'expanse',
): Promise<LookupCompanyResult> {
  const userId = await getUserId()
  if (!microserviceEnabled()) return { result: 'disabled' }
  const cnpj = normalizeCnpj(String(input))
  if (!isValidCnpj(cnpj)) return { result: 'invalid' }
  const [lookup, entry, categories, last] = await Promise.all([
    catalog.getCompany(cnpj, LOOKUP_TIMEOUT_MS).then(
      (company) => company ?? ('not_found' as const),
      () => {
        console.error('Falha ao consultar o serviço de empresas')
        return 'unavailable' as const
      },
    ),
    catalog.findCompany(userId, cnpj, LOOKUP_TIMEOUT_MS).catch(() => null),
    type === 'expanse'
      ? prisma.category.findMany({
          where: { userId, type },
          select: { name: true, icon: true },
          orderBy: { createdAt: 'asc' },
        })
      : null,
    lastPurchase(userId, cnpj, type),
  ])
  if (typeof lookup === 'string') {
    await recordCompanySearch({ userId, cnpj, outcome: lookup })
    const name = last?.name || entry?.name
    if (!name) return { result: lookup }
    return {
      result: 'known',
      reason: lookup,
      name,
      saved: Boolean(entry),
      suggestion: last && { ...last.category, isNew: false },
    }
  }
  const suggestion = categories && suggestCategory(lookup.cnae, categories)
  await recordCompanySearch({
    userId,
    cnpj,
    outcome: 'found',
    suggestedCategory: suggestion?.name,
  })
  return { result: 'found', company: lookup, saved: Boolean(entry), suggestion }
}

export type AddCompanyResult =
  | { ok: true; name: string }
  | { ok: false; message: string }

/**
 * Cadastra pelo CNPJ. `name` serve para a empresa que a consulta não encontra.
 * O erro volta como texto: em produção, o Next oculta a mensagem de exceções.
 */
export async function AddCompany(
  input: string,
  name?: string,
): Promise<AddCompanyResult> {
  const t = await getTranslations('CompanyErrors')
  const userId = await getUserId()
  const cnpj = normalizeCnpj(String(input))
  if (!isValidCnpj(cnpj))
    return { ok: false, message: t('invalidCnpjCheckTheNumbers') }
  try {
    const result = await catalog.addCompany(
      userId,
      cnpj,
      name ? String(name).trim().slice(0, 250) || undefined : undefined,
    )
    if (!result)
      return { ok: false, message: t('iCouldntFindACompanyWith') }
    const { company, created } = result
    return created
      ? { ok: true, name: company.name }
      : { ok: false, message: t('alreadyInCatalog', { name: company.name }) }
  } catch {
    console.error('Falha ao cadastrar a empresa no serviço de empresas')
    return {
      ok: false,
      message: t('companyLookupIsUnavailableTryAgain'),
    }
  }
}

export async function RemoveCompany(input: string) {
  const userId = await getUserId()
  const cnpj = normalizeCnpj(String(input))
  if (isValidCnpj(cnpj)) await catalog.removeCompany(userId, cnpj)
}

/** Produtos que a pessoa já comprou em uma loja e quanto o preço mudou. */
export async function GetCompanyPrices(input: string) {
  const userId = await getUserId()
  const cnpj = normalizeCnpj(String(input))
  const purchases = await prisma.transaction.findMany({
    where: { userId, isActive: true, type: 'expanse', sourceRefId: cnpj },
    orderBy: { date: 'desc' },
    // dois anos de compras semanais
    take: 200,
    select: {
      amount: true,
      date: true,
      fingerprint: true,
      items: {
        select: {
          name: true,
          unitPrice: true,
          quantity: true,
          unit: true,
          size: true,
        },
      },
    },
  })
  const days = purchases.map(({ date }) => date.toISOString().slice(0, 10))
  return {
    // as outras parcelas são da mesma compra
    visits: purchases.filter(
      ({ fingerprint }) => !fingerprint?.includes(':parcela-'),
    ).length,
    spent:
      Math.round(purchases.reduce((sum, { amount }) => sum + amount, 0) * 100) /
      100,
    lastVisit: days[0] ?? null,
    products: quoteProducts(
      purchases.flatMap(({ items }, index) =>
        items.map((item) => ({ ...item, date: days[index] })),
      ),
    ),
  }
}
