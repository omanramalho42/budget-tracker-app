'use server'

import { z } from 'zod'

import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'
import { choiceKey, TRAIL_CHOICES, type TrailChoice } from '@/lib/trail'

/** Deixa um passo para depois ou esconde o cartão do painel. */
export async function SaveTrailChoice(choice: TrailChoice) {
  const key = choiceKey(z.enum(TRAIL_CHOICES).parse(choice))
  const userId = await getNotificationUserId()
  if (!userId) throw new Error('Unauthorized')
  // junta no banco, para não desfazer um guia concluído ao mesmo tempo
  const saved = await prisma.$executeRaw`
    UPDATE "UserSettings"
    SET "tourProgress" = "tourProgress" || jsonb_build_object(${key}::text, 1)
    WHERE "userId" = ${userId}
  `
  // as configurações nascem no /wizard: sem elas, nada foi guardado
  if (!saved) throw new Error('Settings not found')
}
