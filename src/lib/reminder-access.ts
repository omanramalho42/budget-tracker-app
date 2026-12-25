import 'server-only'

import { prisma } from '@/lib/prisma'
import { callAccess } from '@/lib/reminder-call'

/** "A pagar" e "Me devem" são do Deluxe. O admin também usa. */
export async function remindersAllowed(userId: string) {
  const { email } = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true },
  })
  return (await callAccess(userId, email)) !== null
}
