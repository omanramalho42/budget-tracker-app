'use server'

import { currentUser } from '@clerk/nextjs/server'

import {
  isValidCnpj,
  normalizeCnpj,
  suggestCategory,
  type SuggestedCategory,
} from '@/lib/cnpj'
import { recordCompanySearch } from '@/lib/company-search'
import { prisma } from '@/lib/prisma'
import * as catalog from '@/services/microservice/companies'
import { getPriceConsent } from '@/services/microservice/prices'
import { microserviceEnabled } from '@/services/microservice/request'

async function getUserId() {
  const user = await currentUser()
  if (!user) throw new Error('Faça login')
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

/** Confere o CNPJ na Receita e sugere a categoria pelo ramo da empresa. */
export async function LookupCompany(
  input: string,
  type: 'income' | 'expanse',
): Promise<LookupCompanyResult> {
  const userId = await getUserId()
  if (!microserviceEnabled()) return { result: 'disabled' }
  const cnpj = normalizeCnpj(String(input))
  if (!isValidCnpj(cnpj)) return { result: 'invalid' }
  try {
    const [company, entry, categories] = await Promise.all([
      catalog.getCompany(cnpj),
      catalog.findCompany(userId, cnpj),
      type === 'expanse'
        ? prisma.category.findMany({
            where: { userId, type },
            select: { name: true, icon: true },
            orderBy: { createdAt: 'asc' },
          })
        : null,
    ])
    const suggestion =
      company && categories ? suggestCategory(company.cnae, categories) : null
    await recordCompanySearch({
      userId,
      cnpj,
      outcome: company ? 'found' : 'not_found',
      suggestedCategory: suggestion?.name,
    })
    if (!company) return { result: 'not_found' }
    return { result: 'found', company, saved: Boolean(entry), suggestion }
  } catch {
    console.error('Falha ao consultar o serviço de empresas')
    await recordCompanySearch({ userId, cnpj, outcome: 'unavailable' })
    return { result: 'unavailable' }
  }
}

export type AddCompanyResult =
  | { ok: true; name: string }
  | { ok: false; message: string }

/** Cadastra pelo CNPJ. O erro volta como texto: em produção, o Next oculta a mensagem de exceções. */
export async function AddCompany(input: string): Promise<AddCompanyResult> {
  const userId = await getUserId()
  const cnpj = normalizeCnpj(String(input))
  if (!isValidCnpj(cnpj))
    return { ok: false, message: 'CNPJ inválido. Confira os números.' }
  try {
    const result = await catalog.addCompany(userId, cnpj)
    if (!result)
      return { ok: false, message: 'Não encontrei uma empresa com esse CNPJ.' }
    const { company, created } = result
    return created
      ? { ok: true, name: company.name }
      : { ok: false, message: `${company.name} já está no seu catálogo.` }
  } catch {
    console.error('Falha ao cadastrar a empresa no serviço de empresas')
    return {
      ok: false,
      message: 'A consulta de empresas está fora do ar. Tente em instantes.',
    }
  }
}

export async function RemoveCompany(input: string) {
  const userId = await getUserId()
  const cnpj = normalizeCnpj(String(input))
  if (isValidCnpj(cnpj)) await catalog.removeCompany(userId, cnpj)
}
