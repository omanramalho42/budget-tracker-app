'use client'

import { useTranslations } from 'next-intl'
import { Bell, Bot, Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'

export type CreationView = 'assistant' | 'payable' | 'receivable'

type CreationRequest = { view: CreationView; handled: boolean }
export const creationEvent = 'budget-tracker:assistant-creation'

export function requestCreation(view: CreationView) {
  const detail: CreationRequest = { view, handled: false }
  window.dispatchEvent(
    new CustomEvent<CreationRequest>(creationEvent, { detail }),
  )
  return detail.handled
}

export function CreationTabs({
  active,
  onSelect,
  disabled = false,
}: {
  active: CreationView
  onSelect: (view: CreationView) => void
  disabled?: boolean
}) {
  const tAssistant = useTranslations('CustomAssistants')
  const tReminders = useTranslations('Reminders')
  const tabs = [
    { view: 'assistant', icon: Bot, label: tAssistant('createAssistant') },
    { view: 'payable', icon: Bell, label: tReminders('newPayable') },
    { view: 'receivable', icon: Wallet, label: tReminders('newReceivable') },
  ] as const

  return (
    <div
      role="group"
      aria-label={tAssistant('creationType')}
      className="grid grid-cols-3 gap-1 border-b bg-muted/30 p-2 pr-12 sm:px-5 sm:pt-4"
    >
      {tabs.map(({ view, icon: Icon, label }) => (
        <button
          key={view}
          type="button"
          aria-pressed={active === view}
          disabled={disabled}
          onClick={() => onSelect(view)}
          className={cn(
            'flex min-h-10 items-center justify-center gap-2 rounded-lg border-b-2 border-transparent px-2 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:text-sm',
            active === view &&
              'border-orange-500 bg-orange-500/10 text-orange-500',
          )}
        >
          <Icon aria-hidden className="hidden size-4 sm:block" />
          {label}
        </button>
      ))}
    </div>
  )
}
