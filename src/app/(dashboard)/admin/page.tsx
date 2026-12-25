import { notFound } from 'next/navigation'
import { isAdmin } from '@/lib/admin'
import { storedChannelPreferences } from '@/lib/budget-delivery'
import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'
import { ChannelSettings } from '../configuracoes/channel-settings'
import AdminDashboard from './_components/admin-dashboard'
import { LeadAlerts } from './_components/lead-alerts'

export default async function AdminPage() {
  if (!(await isAdmin())) notFound()
  const id = await getNotificationUserId()
  const user = id
    ? await prisma.user.findUnique({
        where: { id },
        select: { id: true, clerkUserId: true },
      })
    : null
  const preferences = user && (await storedChannelPreferences(user.id))
  return (
    <div data-tour="page">
      <AdminDashboard
        alerts={
          user && (
            <LeadAlerts enabled={preferences?.leadAlertsEnabled ?? true}>
              <ChannelSettings userId={user.id} clerkUserId={user.clerkUserId} />
            </LeadAlerts>
          )
        }
      />
    </div>
  )
}
