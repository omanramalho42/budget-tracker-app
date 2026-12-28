'use client'

import { useLayoutEffect, useRef } from 'react'
import { ArrowUp, AudioLines, Mic, Paperclip, Trash2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { usePlanGate, usePlansDialog } from '@/components/plans/plans-dialog'
import { useCredits } from '@/hooks/use-credits'
import { MAX_AUDIO_SECONDS, MAX_QUESTION_LENGTH } from '@/lib/assistant/config'
import { featureCredits } from '@/lib/plan-catalog'
import { primeUiSound } from '@/lib/ui-sounds'

import { cn } from '@/lib/utils'

import { useRenewalDate } from '../credits-pill'
import { ChatPhoto } from './chat-photo'
import { useAudioRecorder } from './use-audio-recorder'

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export function Composer({
  value,
  onChange,
  onSend,
  onAudio,
  photo,
  onPhoto,
  onCall,
  busy,
}: {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  onAudio: (audio: Blob) => void
  /** Endereço da foto anexada, que espera o envio. */
  photo?: string
  /** Anexa outra foto, ou tira a que está lá. */
  onPhoto: (photo: File | null) => void
  onCall: () => void
  busy: boolean
}) {
  const t = useTranslations('Monny')
  const renewal = useRenewalDate()
  const { data: credits } = useCredits()
  const showPlans = usePlansDialog()
  const allowed = usePlanGate()
  const recorder = useAudioRecorder((problem) => toast.error(t(problem)))
  const textRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const empty = !value.trim() && !photo
  const spent = credits?.remaining === 0

  const record = async () => {
    primeUiSound('ai-reply')
    if (await allowed(featureCredits.chatAudio)) await recorder.start()
  }
  const sendAudio = async () => {
    primeUiSound('ai-reply')
    const audio = await recorder.finish()
    if (audio) onAudio(audio)
  }

  useLayoutEffect(() => {
    const field = textRef.current
    if (!field) return
    field.style.height = 'auto'
    field.style.height = `${Math.min(field.scrollHeight, 144)}px`
    // o campo volta à tela depois de uma gravação
  }, [value, recorder.recording])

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
        {recorder.recording ? (
          <div className="flex items-center gap-2 rounded-2xl border border-primary bg-card p-1.5 shadow-sm">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t('discardAudio')}
              onClick={recorder.cancel}
              className="size-11 shrink-0 rounded-xl text-muted-foreground"
            >
              <Trash2 aria-hidden className="size-5" />
            </Button>
            <span
              aria-hidden
              className={cn(
                'size-2.5 shrink-0 rounded-full bg-rose-500',
                recorder.seconds < MAX_AUDIO_SECONDS &&
                  'animate-pulse motion-reduce:animate-none',
              )}
            />
            <span role="timer" className="font-medium tabular-nums">
              {clock(recorder.seconds)}
            </span>
            <span
              role="status"
              className="min-w-0 flex-1 truncate text-sm text-muted-foreground"
            >
              {t(
                recorder.seconds < MAX_AUDIO_SECONDS
                  ? 'recording'
                  : 'recordingLimit',
              )}
            </span>
            <Button
              type="button"
              size="icon"
              autoFocus
              aria-label={t('sendAudio')}
              onClick={sendAudio}
              className="size-11 shrink-0 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <ArrowUp aria-hidden className="size-5" />
            </Button>
          </div>
        ) : (
          <div className="rounded-2xl border bg-card p-1.5 shadow-sm transition-colors focus-within:border-primary">
            {photo && (
              <div className="mb-1.5 flex items-center gap-3 rounded-xl bg-muted/60 p-2">
                <ChatPhoto
                  key={photo}
                  src={photo}
                  className="size-16 shrink-0 rounded-lg"
                />
                <p className="min-w-0 flex-1 text-sm text-muted-foreground">
                  {t('photoReady', {
                    credits: featureCredits.scan,
                    withText: featureCredits.scan + featureCredits.chat,
                  })}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={busy}
                  aria-label={t('removePhoto')}
                  onClick={() => onPhoto(null)}
                  className="size-11 shrink-0 rounded-xl text-muted-foreground"
                >
                  <X aria-hidden className="size-5" />
                </Button>
              </div>
            )}
            <div className="flex items-end gap-1">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) onPhoto(file)
                  // permite escolher a mesma foto de novo
                  event.target.value = ''
                }}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={busy}
                aria-label={t('attachPhoto')}
                title={t('attachPhoto')}
                onClick={() => fileRef.current?.click()}
                className="size-11 shrink-0 rounded-xl text-muted-foreground"
              >
                <Paperclip aria-hidden className="size-5" />
              </Button>
              {/* 16px no celular: abaixo disso o iPhone dá zoom ao focar */}
              <textarea
                ref={textRef}
                rows={1}
                value={value}
                maxLength={MAX_QUESTION_LENGTH}
                placeholder={t(photo ? 'photoCaption' : 'message')}
                aria-label={t('message')}
                onChange={(event) => onChange(event.target.value)}
                onPaste={(event) => {
                  const image = Array.from(event.clipboardData.files).find(
                    ({ type }) => type.startsWith('image/'),
                  )
                  if (!image || busy) return
                  event.preventDefault()
                  onPhoto(image)
                }}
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
              {empty && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={busy}
                  aria-label={t('recordAudio')}
                  title={t('recordAudio')}
                  onClick={record}
                  className="size-11 shrink-0 rounded-xl text-muted-foreground"
                >
                  <Mic aria-hidden className="size-5" />
                </Button>
              )}
              <Button
                type={empty ? 'button' : 'submit'}
                size="icon"
                disabled={busy}
                aria-label={empty ? t('talkLive') : t('send')}
                onClick={empty ? onCall : undefined}
                className="size-11 shrink-0 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {empty ? (
                  <AudioLines aria-hidden className="size-5" />
                ) : (
                  <ArrowUp aria-hidden className="size-5" />
                )}
              </Button>
            </div>
          </div>
        )}
      </form>
    </div>
  )
}
