'use server'

import { currentUser } from '@clerk/nextjs/server'

import { isValidCnpj, normalizeCnpj } from '@/lib/cnpj'
import { lookupCompany } from '@/lib/company-lookup'
import { prisma } from '@/lib/prisma'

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
  return prisma.company.findMany({
    where: { userId },
    select: {
      id: true,
      cnpj: true,
      name: true,
      activity: true,
      city: true,
      state: true,
    },
    orderBy: { name: 'asc' },
  })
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
  const key = { userId_cnpj: { userId, cnpj } }
  const saved = await prisma.company.findUnique({ where: key })
  if (saved)
    return { ok: false, message: `${saved.name} já está no seu catálogo.` }
  const company = await lookupCompany(cnpj)
  if (!company)
    return {
      ok: false,
      message: 'Não encontrei essa empresa agora. Tente de novo em instantes.',
    }
  const { name } = await prisma.company.upsert({
    where: key,
    create: { ...company, name: company.name || company.legalName, userId },
    update: {},
  })
  return { ok: true, name }
}

export async function RemoveCompany(id: string) {
  const userId = await getUserId()
  await prisma.company.deleteMany({ where: { id: String(id), userId } })
}
