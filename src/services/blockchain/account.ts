import 'server-only'

import { currentUser } from '@clerk/nextjs/server'

import { isAdmin } from '@/lib/admin'
import { prisma } from '@/lib/prisma'

import { blockchainEnabled } from './client'

/** Conta que pode usar o atalho. Em teste, só a do admin. */
export async function blockchainAccount() {
  if (!blockchainEnabled() || !(await isAdmin())) return null
  const user = await currentUser()
  if (!user) return null
  const account = await prisma.user.findUnique({
    where: { clerkUserId: user.id },
    select: { id: true },
  })
  return (
    account && {
      id: account.id,
      name: user.fullName || user.firstName || 'Budget',
    }
  )
}
