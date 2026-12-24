'use client'

import { useLayoutEffect, useRef } from 'react'
import { ArrowUp, AudioLines } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'
import { usePlansDialog } from '@/components/plans/plans-dialog'
import { useCredits } from '@/hooks/use-credits'
import { MAX_QUESTION_LENGTH } from '@/lib/assistant/config'

import { useRenewalDate } from '../credits-pill'

export function Composer({
  value,
  onChange,
  onSend,
  onCall,
  busy,
}: {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  onCall: () => void
  busy: boolean
}) {
  const t = useTranslations('Monny')
  const renewal = useRenewalDate()
  const { data: credits } = useCredits()
  const showPlans = usePlansDialog()
  const textRef = useRef<HTMLTextAreaElement>(null)
  const empty = !value.trim()
  const spent = credits?.remaining === 0

  useLayoutEffect(() => {
    const field = textRef.current
    if (!field) return
    field.style.height = 'auto'
    field.style.height = `${Math.min(field.scrollHeight, 144)}px`
  }, [value])

  return (
    <div className="shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
      <form
        className="mx-auto w-full max-w-3xl"
        onSubmit={(event) => {
          event.preventDefault()
          onSend()
        }}
      >
        {spent && (
          <p className="mb-2 rounded-2xl bg-rose-500/10 px-4 py-2 text-center text-sm text-rose-700 dark:text-rose-300">
            {credits.status === 'renews' && credits.endsAt
              ? t('outOfCredits', { date: renewal(credits.endsAt) })
              : t(credits.status === 'trial' ? 'trialSpent' : 'noPlan')}{' '}
            <button
              type="button"
              onClick={() =>
                showPlans(credits.status === 'expired' ? 'expired' : 'credits')
              }
              className="font-semibold underline"
            >
              {t(credits.status === 'renews' ? 'learnMore' : 'seePlans')}
            </button>
          </p>
        )}
        <div className="flex items-end gap-2 rounded-[28px] border bg-card p-1.5 pl-5 shadow-lg shadow-violet-500/10 transition-colors focus-within:border-violet-500">
          {/* 16px no celular: abaixo disso o iPhone dá zoom ao focar */}
          <textarea
            ref={textRef}
            rows={1}
            value={value}
            maxLength={MAX_QUESTION_LENGTH}
            placeholder={t('message')}
            aria-label={t('message')}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault()
                onSend()
              }
            }}
            className="min-w-0 flex-1 resize-none bg-transparent py-2.5 text-base leading-6 outline-none placeholder:text-muted-foreground"
          />
          <Button
            type={empty ? 'button' : 'submit'}
            size="icon"
            disabled={busy}
            aria-label={empty ? t('talkLive') : t('send')}
            onClick={empty ? onCall : undefined}
            className="size-11 shrink-0 rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 text-white hover:from-violet-700 hover:to-indigo-700"
          >
            {empty ? (
              <AudioLines aria-hidden className="size-5" />
            ) : (
              <ArrowUp aria-hidden className="size-5" />
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
