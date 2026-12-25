import { getAchievements } from '@/lib/achievements-data'
import { getNotificationUserId } from '@/lib/notifications'

export const dynamic = 'force-dynamic'

export async function GET() {
  const userId = await getNotificationUserId()
  if (!userId) return new Response(null, { status: 401 })
  return Response.json(await getAchievements(userId))
}
