import 'server-only'

import { regionTranslator, savedRegion } from '@/i18n/region'
import {
  debtorCallGreeting,
  debtorCallInstructions,
} from '@/lib/debtor-call-script'
import { canCall } from '@/lib/phone-call'
import { prisma } from '@/lib/prisma'
import { debtorCallsOpen, reminderAccess } from '@/lib/reminder-access'
import { runCall } from '@/lib/reminder-call'
import { inviterName } from '@/lib/reminders'

/**
 * Liga uma vez no dia para quem aceitou e devolve o que ainda falta encerrar.
 * `due` confere de novo na hora: a pessoa pode ter pago ou pedido para parar.
 */
export async function dialDebtor(
  inviteId: string,
  day: string,
  due: NonNullable<
    Parameters<typeof prisma.reminderInvite.findFirst>[0]
  >['where'],
) {
  const invite = await prisma.reminderInvite.findFirst({
    where: { id: inviteId, ...due },
    include: {
      reminder: {
        include: { user: { select: { firstName: true, lastName: true } } },
      },
    },
  })
  if (!invite?.call || !canCall(invite.call)) return null
  const { userId, user } = invite.reminder
  const access = await reminderAccess(userId)
  if (!access || !debtorCallsOpen(access)) return null
  const region = savedRegion(invite)
  const { language } = region
  const name =
    inviterName(user) || regionTranslator(region)('DebtorInvite.someoneInText')
  return runCall({
    userId,
    kind: 'debtor',
    dedupeKey: `debtor:${inviteId}:${day}`,
    access,
    phone: invite.call,
    language,
    prepare: async () => ({
      instructions: debtorCallInstructions(language, name),
      greeting: debtorCallGreeting(language),
    }),
  })
}
