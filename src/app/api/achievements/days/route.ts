import { getMonthTransactions } from '@/lib/achievements-data'
import { getNotificationUserId } from '@/lib/notifications'

export async function GET(request: Request) {
  const userId = await getNotificationUserId()
  if (!userId) return new Response(null, { status: 401 })
  const month = new URL(request.url).searchParams.get('month') ?? ''
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(month))
    return new Response(null, { status: 400 })
  return Response.json(await getMonthTransactions(userId, month))
}
