import { toLocale } from '@/i18n/config'
import { savedRegion } from '@/i18n/region'
import { inngest } from '@/lib/inngest/client'
import { wishDetail, type NoticeData } from '@/lib/notices'
import { prisma } from '@/lib/prisma'
import { parseDay, REMINDER_TIME_ZONE, todayIn } from '@/lib/reminders'
import { nextAsk } from '@/lib/wishes'

const PAGE = 50

/**
 * Uma vez por dia, pergunta sobre os desejos que completaram um mês desde a
 * última pergunta. O envio pelos canais fica com `deliver-budget-push`.
 */
export const askAboutWishes = inngest.createFunction(
  {
    id: 'ask-about-wishes',
    triggers: { cron: `TZ=${REMINDER_TIME_ZONE} 30 11 * * *` },
    concurrency: { limit: 1 },
  },
  async ({ event, step }) => {
    const day = todayIn(REMINDER_TIME_ZONE, new Date(event.ts ?? Date.now()))
    let cursor: string | null = null
    let page = 0
    do {
      const after: string | null = cursor
      cursor = await step.run(`wishes-page-${page++}`, () =>
        recordWishNotices(day, after),
      )
    } while (cursor)
  },
)

/** Avisa uma página de pessoas e devolve a última, se houver mais. */
export async function recordWishNotices(day: string, after: string | null) {
  const due = {
    status: 'wanted',
    remind: true,
    nextAskAt: { lte: parseDay(day) },
  }
  const users = await prisma.user.findMany({
    where: { ...(after ? { id: { gt: after } } : {}), wishes: { some: due } },
    orderBy: { id: 'asc' },
    take: PAGE,
    select: {
      id: true,
      settings: { select: { language: true, country: true } },
      wishes: {
        where: due,
        orderBy: { nextAskAt: 'asc' },
        select: { id: true, title: true },
      },
    },
  })
  for (const { id: userId, settings, wishes } of users) {
    const data: Extract<NoticeData, { type: 'wish' }> = {
      type: 'wish',
      items: wishes.map(({ title }) => title),
    }
    const region = savedRegion(settings ?? { language: null, country: null })
    // o aviso e a próxima data são gravados juntos: repetir não duplica
    await prisma.$transaction([
      prisma.budgetNotification.createMany({
        skipDuplicates: true,
        data: {
          userId,
          dedupeKey: `wishes:${userId}:${day}`,
          ...wishDetail(data.items, region.language, toLocale(region)),
          data,
        },
      }),
      prisma.wishItem.updateMany({
        where: { id: { in: wishes.map(({ id }) => id) }, ...due },
        data: { askedAt: new Date(), nextAskAt: parseDay(nextAsk(day)) },
      }),
    ])
  }
  return users.length === PAGE ? users[PAGE - 1].id : null
}
