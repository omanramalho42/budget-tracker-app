'use client'

import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { CHAT_PATH } from '@/components/monny-call/voice-call-provider'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

type Summary = {
  userId: string
  day: string
  locale: string
  count: number
  income: string[]
  expenses: string[]
}

export function MonnyPreviousDay({ summary }: { summary: Summary | null }) {
  const t = useTranslations('MonnyPreviousDay')
  // na conversa ele cobriria o campo de mensagem; aparece ao sair dela
  const inChat = usePathname() === CHAT_PATH
  const [visible, setVisible] = useState(false)
  const [open, setOpen] = useState(false)
  const key = summary && `@monny-previous-day:${summary.userId}:${summary.day}`

  useEffect(() => {
    if (!key) return
    try {
      if (localStorage.getItem(key)) return
    } catch {
      /* armazenamento indisponível */
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    const showWhenReady = () => {
      if (document.querySelector('[data-monny-news]')) {
        if (timer) clearTimeout(timer)
        timer = undefined
        return
      }
      if (timer) return
      timer = setTimeout(() => {
        timer = undefined
        if (document.querySelector('[data-monny-news]')) return
        setVisible(true)
        try {
          localStorage.setItem(key, '1')
        } catch {
          /* mostra novamente na próxima visita */
        }
        observer.disconnect()
      }, 700)
    }
    const observer = new MutationObserver(showWhenReady)
    observer.observe(document.body, { childList: true, subtree: true })
    showWhenReady()
    return () => {
      observer.disconnect()
      if (timer) clearTimeout(timer)
    }
  }, [key])

  if (!summary) return null
  const date = new Intl.DateTimeFormat(summary.locale, {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${summary.day}T12:00:00Z`))
  const hasActivity = summary.count > 0
  return (
    <>
      {visible && !inChat && (
        <aside
          className="fixed bottom-4 left-4 z-40 flex max-w-[min(420px,calc(100vw-2rem))] items-center gap-3 rounded-2xl border border-violet-500/40 bg-card p-3 shadow-2xl sm:bottom-6 sm:left-6"
          aria-label={t('title')}
        >
          <Image
            src="/monny/monny.webp"
            alt=""
            width={72}
            height={72}
            className="size-16 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <p className="font-semibold">{t('title')}</p>
            <p className="text-sm text-muted-foreground">
              {hasActivity ? t('intro', { date }) : t('empty', { date })}
            </p>
            <div className="mt-2 flex gap-2">
              <Button
                size="sm"
                className="bg-orange-500 text-white hover:bg-orange-600"
                onClick={() => {
                  setVisible(false)
                  setOpen(true)
                }}
              >
                {t('seeSummary')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setVisible(false)}
              >
                {t('later')}
              </Button>
            </div>
          </div>
        </aside>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>{t('dialogTitle', { date })}</DialogTitle>
            <DialogDescription>
              {hasActivity
                ? t('count', { count: summary.count })
                : t('empty', { date })}
            </DialogDescription>
          </DialogHeader>
          {hasActivity && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border bg-emerald-500/10 p-4">
                <p className="text-sm text-muted-foreground">{t('income')}</p>
                <p className="mt-1 font-semibold tabular-nums text-emerald-400">
                  {summary.income.length ? summary.income.join(' + ') : '—'}
                </p>
              </div>
              <div className="rounded-xl border bg-rose-500/10 p-4">
                <p className="text-sm text-muted-foreground">{t('expenses')}</p>
                <p className="mt-1 font-semibold tabular-nums text-rose-400">
                  {summary.expenses.length ? summary.expenses.join(' + ') : '—'}
                </p>
              </div>
            </div>
          )}
          <Button onClick={() => setOpen(false)}>{t('close')}</Button>
        </DialogContent>
      </Dialog>
    </>
  )
}
