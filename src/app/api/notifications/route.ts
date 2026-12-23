import { getTranslations } from 'next-intl/server'
import {
  getBudgetNotifications,
  getNotificationUserId,
} from '@/lib/notifications'

export const dynamic = 'force-dynamic'

export async function GET() {
  const t = await getTranslations('NotificationsApi')
  const userId = await getNotificationUserId()
  if (!userId)
    return Response.json({ error: t('pleaseSignInAgain') }, { status: 401 })
  return Response.json(await getBudgetNotifications(userId), {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
