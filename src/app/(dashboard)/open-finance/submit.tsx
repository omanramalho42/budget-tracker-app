'use client'

import type { ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

import { Button } from '@/components/ui/button'

export function Submit({
  children,
  secondary,
}: {
  children: ReactNode
  secondary?: boolean
}) {
  const { pending } = useFormStatus()
  return (
    <Button
      type="submit"
      variant={secondary ? 'outline' : 'default'}
      disabled={pending}
      aria-busy={pending}
    >
      {children}
    </Button>
  )
}
