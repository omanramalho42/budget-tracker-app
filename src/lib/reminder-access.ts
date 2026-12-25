import 'server-only'

import { prisma } from '@/lib/prisma'
import { callAccess, callsOpen } from '@/lib/reminder-call'
import { smsSender } from '@/lib/budget-delivery'

/** "A pagar" e "Me devem" são do Deluxe. O admin também usa. */
export async function reminderAccess(userId: string) {
  const { email } = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true },
  })
  return callAccess(userId, email)
}

export const remindersAllowed = async (userId: string) =>
  (await reminderAccess(userId)) !== null

/** O aceite da ligação é confirmado por SMS, no próprio celular da pessoa. */
export const debtorCallsOpen = (
  access: Awaited<ReturnType<typeof reminderAccess>>,
) => access !== null && callsOpen(access) && smsSender() !== null
