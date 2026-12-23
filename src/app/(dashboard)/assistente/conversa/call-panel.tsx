'use client'

import { useEffect, useState, type RefObject } from 'react'
import { Mic, MicOff, PhoneOff } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Monny } from '@/components/monny'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { MessageList, type ChatMessage } from './message-list'
import type { CallStatus } from './use-voice-call'

const LABEL = {
  off: 'connecting',
  connecting: 'connecting',
  listening: 'listening',
  thinking: 'thinkingLive',
  speaking: 'speaking',
} as const

function Timer({ since }: { since: number }) {
  const [now, setNow] = useState(since)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.floor((now - since) / 1000))
  return (
    <span className="tabular-nums">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  )
}

export function CallPanel({
  status,
  muted,
  startedAt,
  levelRef,
  messages,
  onMute,
  onEnd,
}: {
  status: CallStatus
  muted: boolean
  startedAt: number | null
  /** Recebe `--level`, o volume da voz, para animar o Monny. */
  levelRef: RefObject<HTMLDivElement>
  messages: ChatMessage[]
  onMute: () => void
  onEnd: () => void
}) {
  const t = useTranslations('Monny')
  const mood =
    status === 'speaking' || status === 'thinking' || status === 'listening'
      ? status
      : 'idle'
  const talking = messages.length > 0
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={levelRef}
        className={cn(
          'relative flex shrink-0 flex-col items-center gap-3 px-4 pb-3 pt-2 text-center',
          !talking && 'flex-1 justify-center',
        )}
      >
        <div
          className={cn(
            'relative grid place-items-center transition-[height,width] duration-500',
            talking ? 'size-40 sm:size-52' : 'size-64 sm:size-80',
          )}
        >
          <span aria-hidden className="monny-ring" />
          <span aria-hidden className="monny-ring" />
          <Monny mood={mood} className="size-full" />
        </div>
        <p
          aria-live="polite"
          className={cn('font-semibold', talking ? 'text-lg' : 'text-2xl')}
        >
          {muted && status === 'listening' ? t('muted') : t(LABEL[status])}
        </p>
        <p className="flex items-center gap-2 rounded-full border bg-background/60 px-3 py-1.5 text-xs text-muted-foreground">
          <span aria-hidden className="monny-bars">
            <i />
            <i />
            <i />
            <i />
          </span>
          {t('aiVoice')}
          {startedAt && <Timer since={startedAt} />}
        </p>
      </div>
      {talking && <MessageList messages={messages} thinking={false} />}
      <div className="flex shrink-0 justify-center px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
        <div className="flex items-center gap-2 rounded-full border bg-card p-2 shadow-xl shadow-violet-500/10">
          <Button
            variant="secondary"
            size="icon"
            disabled={status === 'connecting'}
            aria-pressed={muted}
            aria-label={muted ? t('unmute') : t('mute')}
            onClick={onMute}
            className={cn(
              'size-14 rounded-full',
              muted &&
                'bg-amber-500/20 text-amber-700 hover:bg-amber-500/30 dark:text-amber-300',
            )}
          >
            {muted ? (
              <MicOff aria-hidden className="size-6" />
            ) : (
              <Mic aria-hidden className="size-6" />
            )}
          </Button>
          <Button
            onClick={onEnd}
            className="h-14 gap-2 rounded-full bg-rose-600 px-6 text-base font-semibold text-white hover:bg-rose-700"
          >
            <PhoneOff aria-hidden className="size-5" />
            {t('endCall')}
          </Button>
        </div>
      </div>
    </div>
  )
}
