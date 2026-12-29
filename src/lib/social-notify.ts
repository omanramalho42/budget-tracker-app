import 'server-only'

import { savedRegion } from '@/i18n/region'
import { inngest } from '@/lib/inngest/client'
import { prisma } from '@/lib/prisma'
import {
  goesByEmail,
  socialNoticeKey,
  socialNoticeText,
  type SocialNoticeData,
} from '@/lib/social-notices'

/**
 * Avisa outras pessoas no sino e por push. Quem aciona o aviso é outra pessoa,
 * então ele nunca gasta SMS nem WhatsApp. Um aviso que falha não desfaz o que
 * já foi gravado.
 */
export async function notifyPeople(
  userIds: string[],
  data: Omit<SocialNoticeData, 'type'>,
  /** O que identifica o acontecimento: repetido, não avisa de novo. */
  ...key: string[]
) {
  if (!userIds.length) return
  try {
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: {
        id: true,
        settings: { select: { language: true, country: true } },
      },
    })
    const now = new Date()
    const notice = { type: 'social' as const, ...data }
    const created = await prisma.budgetNotification.createManyAndReturn({
      skipDuplicates: true,
      data: users.map(({ id, settings }) => {
        const { language } = savedRegion(
          settings ?? { language: null, country: null },
        )
        const { title, message } = socialNoticeText(notice, language)
        return {
          userId: id,
          dedupeKey: socialNoticeKey(data.event, id, ...key),
          title,
          message,
          data: notice,
          smsProcessedAt: now,
          whatsappProcessedAt: now,
          ...(!goesByEmail(data.event) && { emailProcessedAt: now }),
        }
      }),
      select: { id: true },
    })
    // na hora, sem esperar a fila de 5 em 5 minutos, que ainda entrega se falhar
    if (created.length && process.env.INNGEST_EVENT_KEY)
      await inngest.send(
        created.map(({ id }) => ({
          id: `budget-notice-${id}`,
          name: 'app/budget.notification.created',
          data: { notificationId: id },
        })),
      )
  } catch (error) {
    console.error('Falha ao avisar outra pessoa.', data.event, error)
  }
}
