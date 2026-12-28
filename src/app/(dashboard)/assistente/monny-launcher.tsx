'use client'

import { useRef } from 'react'
import { AudioLines, ChevronRight, Paperclip } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

import { CreditsPill } from './credits-pill'
import { saveHandoff, savePhotoHandoff } from './handoff'
import { MonnyBanner } from './monny-banner'
import { SUGGESTIONS } from './suggestions'

const CHAT = '/assistente/conversa'

/** Atalho da página de análise para a conversa com o Monny. */
export function MonnyLauncher({ className }: { className?: string }) {
  const t = useTranslations('Monny')
  const router = useRouter()
  const photoRef = useRef<HTMLInputElement>(null)
  const openWithPhoto = (photo?: File) => {
    if (!photo) return
    if (!photo.type.startsWith('image/')) {
      toast.error(t('photoOnlyImages'))
      return
    }
    savePhotoHandoff(photo)
    router.push(CHAT)
  }
  return (
    <Card
      className={cn(
        'flex flex-col gap-4 overflow-hidden rounded-[32px] p-2',
        className,
      )}
    >
      <MonnyBanner
        title={t('talkToMonny')}
        description={t('launcherDescription')}
        greeting={t('hello')}
        className="shadow-none sm:p-6"
      />
      <ul className="flex flex-col divide-y px-3">
        {SUGGESTIONS.map(({ text, icon: Icon, color }) => (
          <li key={text}>
            <Link
              href={CHAT}
              onClick={() => saveHandoff({ question: t(text) })}
              className="group flex min-h-14 items-center gap-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className={cn('rounded-xl p-2.5', color)}>
                <Icon aria-hidden className="size-4" />
              </span>
              <span className="min-w-0 flex-1">{t(text)}</span>
              <ChevronRight
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-auto space-y-3 px-3 pb-3">
        <CreditsPill />
        <input
          ref={photoRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            openWithPhoto(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => photoRef.current?.click()}
          className="h-12 w-full gap-2 rounded-xl"
        >
          <Paperclip aria-hidden className="size-4" />
          {t('sendReceipt')}
        </Button>
        <div className="grid gap-2 min-[400px]:grid-cols-2">
          <Button
            asChild
            className="h-12 rounded-xl"
          >
            <Link href={CHAT}>{t('openChat')}</Link>
          </Button>
          <Button asChild variant="outline" className="h-12 gap-2 rounded-full">
            <Link href={CHAT} onClick={() => saveHandoff({ voice: true })}>
              <AudioLines aria-hidden className="size-4" />
              {t('talkLive')}
            </Link>
          </Button>
        </div>
      </div>
    </Card>
  )
}
