import { z } from 'zod'
import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'
import { newUserSettings } from '@/i18n/region'
import { TOUR_PAGE_IDS, TOUR_VERSION } from '@/lib/tour-pages'

const inputSchema = z.object({ page: z.enum(TOUR_PAGE_IDS) })

function progressFrom(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, number] =>
      typeof entry[1] === 'number' && Number.isFinite(entry[1])),
  )
}

export async function GET() {
  const userId = await getNotificationUserId()
  if (!userId) return Response.json({ error: 'Não autenticado' }, { status: 401 })
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { tourProgress: true },
  })
  return Response.json({ completed: progressFrom(settings?.tourProgress) })
}

export async function POST(request: Request) {
  const userId = await getNotificationUserId()
  if (!userId) return Response.json({ error: 'Não autenticado' }, { status: 401 })
  const input = inputSchema.safeParse(await request.json().catch(() => null))
  if (!input.success) return Response.json({ error: 'Página inválida' }, { status: 400 })
  await prisma.userSettings.upsert({
    where: { userId },
    create: { userId, ...newUserSettings() },
    update: {},
  })
  // junta no banco, para não desfazer uma escolha da trilha feita ao mesmo tempo
  const [settings] = await prisma.$queryRaw<{ tourProgress: unknown }[]>`
    UPDATE "UserSettings"
    SET "tourProgress" = "tourProgress" || jsonb_build_object(${input.data.page}::text, ${TOUR_VERSION}::int)
    WHERE "userId" = ${userId}
    RETURNING "tourProgress"
  `
  return Response.json({ completed: progressFrom(settings?.tourProgress) })
}
