'use server'

import { z } from 'zod'

import { isAchievementKey } from '@/lib/achievements'
import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'

const celebratedSchema = z.object({
  /** dia comemorado, se a sequência apareceu */
  day: z.string().date().nullable(),
  keys: z.array(z.string().refine(isAchievementKey)).max(50),
})

/** A comemoração apareceu: não repete, nem em outro aparelho. */
export async function MarkCelebrated(form: z.infer<typeof celebratedSchema>) {
  const { day, keys } = celebratedSchema.parse(form)
  const userId = await getNotificationUserId()
  if (!userId) return
  const data = { celebrated: true }
  await prisma.$transaction([
    prisma.achievement.updateMany({
      where: { userId, key: { in: keys } },
      data,
    }),
    prisma.activityDay.updateMany({
      where: { userId, day: { in: day ? [new Date(day)] : [] } },
      data,
    }),
  ])
}
