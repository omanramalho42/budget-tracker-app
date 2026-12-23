'use client'

import { Mic } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'

import { Monny } from '@/components/monny'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

import { CreditsPill } from './credits-pill'
import { saveHandoff } from './handoff'
import { SUGGESTIONS } from './suggestions'

const CHAT = '/assistente/conversa'

/** Atalho da página de análise para a conversa com o Monny. */
export function MonnyLauncher({ className }: { className?: string }) {
  const t = useTranslations('Monny')
  return (
    <Card
      className={cn(
        'flex flex-col gap-5 overflow-hidden bg-gradient-to-b from-violet-500/10 to-transparent p-5 sm:p-6',
        className,
      )}
    >
      <div className="flex items-center gap-4">
        <Monny className="size-28 shrink-0" />
        <div className="min-w-0 space-y-2">
          <CreditsPill />
          <h2 className="text-xl font-bold leading-tight">
            {t('talkToMonny')}
          </h2>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        {t('launcherDescription')}
      </p>
      <ul className="flex flex-col gap-2">
        {SUGGESTIONS.map(({ text, icon: Icon, color }) => (
          <li key={text}>
            <Link
              href={CHAT}
              onClick={() => saveHandoff({ question: t(text) })}
              className="flex min-h-12 items-center gap-3 rounded-2xl border bg-background/60 px-3 py-2 text-sm font-medium transition-colors hover:border-violet-500/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500"
            >
              <span className={cn('rounded-xl p-2', color)}>
                <Icon aria-hidden className="size-4" />
              </span>
              {t(text)}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-auto grid gap-2 sm:grid-cols-2">
        <Button
          asChild
          className="h-12 rounded-full bg-violet-600 text-white hover:bg-violet-700"
        >
          <Link href={CHAT}>{t('openChat')}</Link>
        </Button>
        <Button asChild variant="outline" className="h-12 gap-2 rounded-full">
          <Link href={CHAT} onClick={() => saveHandoff({ voice: true })}>
            <Mic aria-hidden className="size-4" />
            {t('talkLive')}
          </Link>
        </Button>
      </div>
    </Card>
  )
}
