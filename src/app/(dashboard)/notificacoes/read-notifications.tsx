'use client'

import { useFormStatus } from 'react-dom'
import { Button } from '@/components/ui/button'

export function ReadNotificationsButton() {
  const { pending } = useFormStatus()
  return (
    <Button variant="outline" disabled={pending}>
      {pending ? 'Atualizando…' : 'Marcar todas como lidas'}
    </Button>
  )
}
