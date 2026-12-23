'use server'

import { currentUser } from '@clerk/nextjs/server'

import { isValidCnpj, normalizeCnpj } from '@/lib/cnpj'
import { prisma } from '@/lib/prisma'
import * as catalog from '@/services/microservice/companies'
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
