'use client'

import { useState } from 'react'
import { Copy, Link2, Loader2, MessageCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { CreateInviteLink } from '@/app/(dashboard)/_actions/social'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useSocialAction } from '@/hooks/use-social'
import { whatsappLink } from '@/lib/reminders'
import type { InviteLinkInput } from '@/schema/social'

/** Cria o link do convite e o entrega por WhatsApp ou copiado. */
export function ShareLink({
  invite,
  message,
}: {
  invite: InviteLinkInput
  message: (link: string) => string
}) {
  const t = useTranslations('Social')
  const [link, setLink] = useState('')
  const create = useSocialAction(
    () => CreateInviteLink(invite),
    (token) => setLink(`${window.location.origin}/convite/${token}`),
  )
  if (!link)
    return (
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-full gap-2"
        disabled={create.isPending}
        onClick={() => create.mutate(undefined)}
      >
        {create.isPending ? (
          <Loader2 aria-hidden className="size-4 animate-spin" />
        ) : (
          <Link2 aria-hidden className="size-4" />
        )}
        {t('createLink')}
      </Button>
    )
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast.success(t('copied'))
    } catch {
      toast.error(t('couldntCopy'))
    }
  }
  return (
    <div className="space-y-2">
      <Input
        readOnly
        value={link}
        aria-label={t('link')}
        className="h-11"
        onFocus={(event) => event.target.select()}
      />
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="secondary"
          className="min-h-11 gap-2"
          onClick={copy}
        >
          <Copy aria-hidden className="size-4" /> {t('copy')}
        </Button>
        <Button asChild className="min-h-11 gap-2">
          <a
            href={whatsappLink(null, message(link))}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle aria-hidden className="size-4" /> WhatsApp
          </a>
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {t(invite.kind === 'bill' ? 'linkOnce' : 'linkDays')}
      </p>
    </div>
  )
}
