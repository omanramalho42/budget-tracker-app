import { savedRegion } from '@/i18n/region'
import { TIME_ZONES } from '@/i18n/time-zones'
import { getAchievements } from '@/lib/achievements-data'
import { inngest } from '@/lib/inngest/client'
import { prisma } from '@/lib/prisma'
import {
  ACHIEVEMENT_NOTICE,
  achievementNoticeKey,
  achievementsInNotice,
  achievementText,
  streakNoticeKey,
  streakText,
} from '@/lib/push-notices'

const PAGE = 50
// horas do dia no fuso da pessoa
const FIRST_HOUR = 9
const LAST_HOUR = 21
const STREAK_HOUR = 19
/** Um dia só ainda não é uma sequência a perder. */
const MIN_STREAK = 2

/**
 * De hora em hora, avisa de conquista nova e de sequência prestes a acabar. O
 * envio fica com `deliver-budget-push`.
 */
export const notifyHabits = inngest.createFunction(
  {
    id: 'notify-habits',
    triggers: { cron: '0 * * * *' },
    concurrency: { limit: 1 },
  },
  async ({ event, step }) => {
    const now = event.ts ?? Date.now()
    let cursor: string | null = null
    let page = 0
    do {
      const after: string | null = cursor
      cursor = await step.run(`habits-page-${page++}`, () =>
        recordHabitNotices(new Date(now), after),
      )
    } while (cursor)
  },
)

/** Avisa uma página de pessoas e devolve a última, se houver mais. */
export async function recordHabitNotices(now: Date, after: string | null) {
  const users = await prisma.user.findMany({
    where: {
      ...(after ? { id: { gt: after } } : {}),
      // estes avisos vão só por push
      webPushSubscriptions: { some: {} },
      OR: [
        { budgetNotificationPreference: null },
        { budgetNotificationPreference: { habitAlertsEnabled: true } },
      ],
    },
    orderBy: { id: 'asc' },
    take: PAGE,
    select: {
      id: true,
      settings: { select: { language: true, country: true } },
    },
  })
  for (const { id, settings } of users) {
    const region = savedRegion(settings ?? { language: null, country: null })
    const hour = Number(
      new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        hourCycle: 'h23',
        timeZone: TIME_ZONES[region.country],
      }).format(now),
    )
    if (hour < FIRST_HOUR || hour > LAST_HOUR) continue
    try {
      await recordFor(id, region.language, hour, now)
    } catch (error) {
      // a falha de uma pessoa não pode deixar as outras sem aviso
      console.error('Falha ao verificar sequência e conquistas', id, error)
    }
  }
  return users.length === PAGE ? users[PAGE - 1].id : null
}

async function recordFor(
  userId: string,
  language: Parameters<typeof streakText>[0],
  hour: number,
  now: Date,
) {
  const { today, streak, celebrate } = await getAchievements(userId, now, {
    visit: false,
  })
  const notices: { dedupeKey: string; title: string; message: string }[] = []
  if (celebrate.achievements.length) {
    const sent = await prisma.budgetNotification.findMany({
      where: { userId, dedupeKey: { startsWith: ACHIEVEMENT_NOTICE } },
      select: { dedupeKey: true },
    })
    const known = new Set(
      sent.flatMap(({ dedupeKey }) => achievementsInNotice(dedupeKey)),
    )
    const fresh = celebrate.achievements.filter((key) => !known.has(key))
    if (fresh.length)
      notices.push({
        dedupeKey: achievementNoticeKey(userId, fresh),
        ...achievementText(language, fresh),
      })
  }
  if (
    hour >= STREAK_HOUR &&
    !streak.recordedToday &&
    streak.current >= MIN_STREAK
  )
    notices.push({
      dedupeKey: streakNoticeKey(userId, today, streak.current),
      ...streakText(language, streak.current),
    })
  if (!notices.length) return
  // o email, o SMS e o WhatsApp já nascem resolvidos: só o push sai
  const processed = {
    emailProcessedAt: now,
    smsProcessedAt: now,
    whatsappProcessedAt: now,
  }
  await prisma.budgetNotification.createMany({
    skipDuplicates: true,
    data: notices.map((notice) => ({ userId, ...notice, ...processed })),
  })
}
