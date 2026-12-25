import 'server-only'

import { savedRegion } from '@/i18n/region'
import { paidDetail, type NoticeData } from '@/lib/notices'
import { prisma } from '@/lib/prisma'
import { remainingAmount, REMINDER_TIME_ZONE, todayIn } from '@/lib/reminders'

/** Só quem aceitou o convite pode avisar, e só enquanto está em aberto. */
export const claimable = {
  acceptedAt: { not: null },
  declinedAt: null,
  reminder: { kind: 'receivable', settledAt: null },
}

/**
 * Guarda que a pessoa disse que pagou e avisa o dono do lembrete. Nenhuma
 * transação é criada: o app não vê o dinheiro chegar, e quem confirma é o dono.
 */
export async function claimPaid(token: string) {
  const open = { token, paidClaimedAt: null, ...claimable }
  const invite = await prisma.reminderInvite.findFirst({
    where: open,
    include: {
      reminder: {
        include: {
          user: {
            select: { settings: { select: { language: true, country: true } } },
          },
        },
      },
    },
  })
  if (!invite) return
  const { reminder } = invite
  const data: Extract<NoticeData, { type: 'paid' }> = {
    type: 'paid',
    title: reminder.title,
    amount: remainingAmount(reminder),
    currency: reminder.currency,
  }
  const { language, country } = reminder.user.settings ?? {
    language: null,
    country: null,
  }
  const region = savedRegion({ language, country })
  await prisma.$transaction([
    prisma.reminderInvite.updateMany({
      where: open,
      data: { paidClaimedAt: new Date() },
    }),
    // no máximo um aviso por dia, mesmo que a pessoa repita
    prisma.budgetNotification.createMany({
      skipDuplicates: true,
      data: {
        userId: reminder.userId,
        dedupeKey: `reminders:paid:${invite.id}:${todayIn(REMINDER_TIME_ZONE)}`,
        ...paidDetail(data, region.language),
        data,
      },
    }),
  ])
}
