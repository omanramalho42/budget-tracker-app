'use client'

import { useState } from 'react'
import { Loader2, Send, Share2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { SendItems } from '@/app/(dashboard)/_actions/item-shares'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useSocial, useSocialAction } from '@/hooks/use-social'
import { cn } from '@/lib/utils'
import type { SendItemsInput, SharedItem } from '@/schema/item-share'

import { PersonAvatar } from './person-avatar'
import { ShareLink } from './share-link'

const BY_LINK = 'link'

/** Manda os itens marcados da fatura para um amigo ou por link. */
export function SendItemsDialog({
  issuer,
  total,
  entries,
  onSent,
}: {
  issuer: string | null
  /** Já formatado. */
  total: string
  entries: SharedItem[]
  /** Nome de quem recebeu; vazio quando foi por link. */
  onSent: (name: string) => void
}) {
  const t = useTranslations('SharedItems')
  const [open, setOpen] = useState(false)
  const [to, setTo] = useState('')
  const [note, setNote] = useState('')
  // depois de enviar por link, a lista marcada já mudou atrás da janela
  const [linkId, setLinkId] = useState<string | null>(null)
  const { data, isLoading } = useSocial()
  const send = useSocialAction(
    (input: SendItemsInput) => SendItems(input),
    (id, input) => {
      const friend = data?.friends.find((each) => each.id === input.friendId)
      onSent(friend?.name ?? '')
      if (!friend) return setLinkId(id)
      toast.success(t('sentTo', { name: friend.name }))
      setOpen(false)
    },
  )
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) return
        setTo('')
        setNote('')
        setLinkId(null)
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="gap-2"
          disabled={!entries.length}
        >
          <Share2 aria-hidden className="size-4" />
          {t('share')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] w-[95vw] max-w-lg overflow-y-auto">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/monny/passos/itens.webp"
          alt=""
          width={640}
          height={480}
          className="mt-6 aspect-[2/1] h-auto w-full rounded-xl object-cover"
        />
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl">
            {linkId
              ? t('linkTitle')
              : t('sendTitle', { count: entries.length, total })}
          </DialogTitle>
          <DialogDescription>
            {t(linkId ? 'linkText' : 'sendText')}
          </DialogDescription>
        </DialogHeader>
        {linkId ? (
          <>
            <ShareLink
              invite={{ kind: 'items', itemsId: linkId }}
              message={(link) => t('linkMessage', { link })}
            />
            <Button
              variant="ghost"
              className="min-h-11"
              onClick={() => setOpen(false)}
            >
              {t('done')}
            </Button>
          </>
        ) : (
          <div className="min-w-0 space-y-5">
            <div
              role="group"
              aria-label={t('toWhom')}
              className="flex flex-wrap gap-2"
            >
              {isLoading && (
                <Loader2 aria-hidden className="size-6 animate-spin" />
              )}
              {data?.friends.map((friend) => (
                <button
                  key={friend.id}
                  type="button"
                  aria-pressed={to === friend.id}
                  onClick={() => setTo(friend.id)}
                  className={cn(
                    'flex min-h-11 max-w-full items-center gap-2 rounded-full border py-1 pl-1 pr-4 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                    to === friend.id && 'border-primary bg-primary/15',
                  )}
                >
                  <PersonAvatar {...friend} className="size-8" />
                  <span className="truncate">{friend.name}</span>
                </button>
              ))}
              <button
                type="button"
                aria-pressed={to === BY_LINK}
                onClick={() => setTo(BY_LINK)}
                className={cn(
                  'min-h-11 rounded-full border px-4 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                  to === BY_LINK && 'border-primary bg-primary/15',
                )}
              >
                {t('byLink')}
              </button>
            </div>
            <div className="space-y-2">
              <Label htmlFor="items-note">{t('note')}</Label>
              <Textarea
                id="items-note"
                value={note}
                maxLength={280}
                rows={2}
                placeholder={t('notePlaceholder')}
                className="text-base md:text-sm"
                onChange={(event) => setNote(event.target.value)}
              />
            </div>
            <Button
              type="button"
              className="min-h-12 w-full gap-2"
              disabled={!to || !entries.length || send.isPending}
              onClick={() =>
                send.mutate({
                  friendId: to === BY_LINK ? null : to,
                  issuer: issuer?.slice(0, 80) ?? null,
                  note,
                  entries,
                })
              }
            >
              {send.isPending ? (
                <Loader2 aria-hidden className="size-4 animate-spin" />
              ) : (
                <Send aria-hidden className="size-4" />
              )}
              {t('send')}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
