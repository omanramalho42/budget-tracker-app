import 'server-only'
import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/prisma'

/** Id no banco de quem está com a sessão aberta, ou null. */
export async function sessionUserId() {
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) return null
  const user = await prisma.user.findUnique({
    where: { clerkUserId },
    select: { id: true },
  })
  return user?.id ?? null
}
