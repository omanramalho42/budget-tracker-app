import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { PageContainer, PageHeader } from '@/components/page-layout'
import { NotificationList } from '@/components/notification-list'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  getBudgetNotifications,
  getNotificationUserId,
} from '@/lib/notifications'
import { readBudgetNotifications } from '../_actions/settings'
import { ReadNotificationsButton } from './read-notifications'

export default async function NotificationsPage() {
  const t = await getTranslations('NotificationsPage')
  const userId = await getNotificationUserId()
  if (!userId) redirect('/sign-in')
  const notifications = await getBudgetNotifications(userId)
  return (
    <PageContainer data-tour="page">
      <PageHeader
        title={t('notifications')}
        description={t('recentAlertsFromYourBudgets')}
        actions={
          <Button asChild variant="outline">
            <Link href="/configuracoes#notificacoes">{t('setUpPush')}</Link>
          </Button>
        }
      />
      {notifications?.some((item) => !item.readAt) && (
        <form action={readBudgetNotifications}>
          <ReadNotificationsButton />
        </form>
      )}
      <Card>
        <CardContent className="px-4 py-2">
          <NotificationList notifications={notifications} />
        </CardContent>
      </Card>
    </PageContainer>
  )
}
