'use client'

import type { ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

import { cn } from '@/lib/utils'

/** Desligado durante o envio: dois toques não mandam dois emails. */
export function SubmitButton({
  secondary,
  action,
  children,
}: {
  secondary?: boolean
  /** Quando o formulário tem mais de um botão. */
  action?: (form: FormData) => Promise<void>
  children: ReactNode
}) {
  const { pending } = useFormStatus()
  return (
    <button
      disabled={pending}
      formAction={action}
      className={cn(
        'min-h-14 w-full rounded-2xl px-7 text-lg font-bold transition-colors focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#ff8a2b] disabled:opacity-60',
        secondary
          ? 'border-2 border-violet-300/50 text-white hover:bg-white/10'
          : 'bg-white text-[#1a0b47] hover:bg-violet-100',
      )}
    >
      {children}
    </button>
  )
}
