'use client'

import { useTranslations } from 'next-intl'
import { useFormStatus } from 'react-dom'
import { Button } from '@/components/ui/button'

export function ReadNotificationsButton() {
  const t = useTranslations('ReadNotifications')
  const { pending } = useFormStatus()
  return (
    <Button variant="outline" disabled={pending}>
      {pending ? t('updating') : t('markAllAsRead')}
    </Button>
  )
}
