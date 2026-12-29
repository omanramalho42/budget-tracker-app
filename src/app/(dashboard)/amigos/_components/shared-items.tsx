'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import {
  DeleteItems,
  GetItemShares,
  MarkItemsSeen,
} from '@/app/(dashboard)/_actions/item-shares'
import { ShareLink } from '@/components/social/share-link'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useSocialAction } from '@/hooks/use-social'
import type { ItemShares } from '@/lib/item-shares'
import { formatMoney } from '@/lib/reminders'

import { ItemsReview } from './items-review'

type Sent = ItemShares['sent'][number]

/** Itens de fatura que recebi ou enviei. Sem nenhum, não aparece. */
export function SharedItems() {
  const t = useTranslations('SharedItems')
  // dentro de "social": as mesmas ações atualizam os dois
  const { data } = useQuery({
    queryKey: ['social', 'items'],
    queryFn: () => GetItemShares(),
    refetchInterval: 60_000,
  })
  const [open, setOpen] = useState<string | null>(null)
  const [linking, setLinking] = useState<string | null>(null)
  const seen = useSocialAction((id: string) => MarkItemsSeen(id))
  const remove = useSocialAction(
    (id: string) => DeleteItems(id),
    () => toast.success(t('removed')),
  )
  if (!data?.received.length && !data?.sent.length) return null
  const received = data.received.find(({ id }) => id === open)
  const back = data.sent.find(({ id }) => id === open)

  return (
    <section aria-labelledby="shared-items" className="min-w-0 space-y-4">
      <h2 id="shared-items" className="text-lg font-semibold">
        {t('title')}
      </h2>
      {data.received.map((share) => (
        <Card
          key={share.id}
          className="flex flex-col overflow-hidden rounded-2xl border-primary/40 sm:flex-row"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/monny/passos/itens.webp"
            alt=""
            width={640}
            height={480}
            className="h-36 w-full object-cover sm:h-auto sm:w-44"
          />
          <div className="min-w-0 flex-1 space-y-3 p-4">
            <div>
              <p className="break-words font-semibold">
                {t('receivedFrom', { name: share.person.name })}
              </p>
              <p className="text-sm text-muted-foreground">
                {[
                  t('itemCount', { count: share.items.length }),
                  formatMoney(sum(share.items), share.currency),
                  share.issuer,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            {share.note && <Note text={share.note} />}
            <Button
              className="min-h-11"
              onClick={() => {
                setOpen(share.id)
                if (!share.seen) seen.mutate(share.id)
              }}
            >
              {t('review')}
            </Button>
          </div>
        </Card>
      ))}
      {data.sent.length > 0 && (
        <Card className="divide-y rounded-2xl">
          {data.sent.map((share) => (
            <div key={share.id} className="flex items-start gap-3 p-4 text-sm">
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="break-words font-medium">
                  {share.person
                    ? t('sentToTitle', { name: share.person.name })
                    : t('sentByLink')}
                </p>
                <p className="text-muted-foreground">
                  {t('itemCount', { count: share.count })} ·{' '}
                  {formatMoney(share.total, share.currency)}
                </p>
                <Badge variant="secondary">{statusOf(share, t)}</Badge>
                <div className="flex flex-wrap gap-2">
                  {share.items.length > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-h-10"
                      onClick={() => setOpen(share.id)}
                    >
                      {t('takeBack', { count: share.items.length })}
                    </Button>
                  )}
                  {!share.person && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-h-10"
                      onClick={() => setLinking(share.id)}
                    >
                      {t('sendLink')}
                    </Button>
                  )}
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="size-11 shrink-0 text-muted-foreground"
                aria-label={t(
                  share.status === 'pending' ? 'cancelSend' : 'removeSend',
                )}
                disabled={remove.isPending}
                onClick={() => remove.mutate(share.id)}
              >
                <Trash2 aria-hidden className="size-4" />
              </Button>
            </div>
          ))}
        </Card>
      )}
      <Dialog
        open={Boolean(received ?? back)}
        onOpenChange={(next) => !next && setOpen(null)}
      >
        <DialogContent className="max-h-[92dvh] w-[95vw] max-w-lg overflow-y-auto">
          <DialogHeader className="text-left">
            <DialogTitle className="pr-6 text-xl">
              {received
                ? t('receivedFrom', { name: received.person.name })
                : t('backTitle')}
            </DialogTitle>
            <DialogDescription>
              {t(received ? 'reviewText' : 'backText')}
            </DialogDescription>
          </DialogHeader>
          {received?.note && <Note text={received.note} />}
          {(received ?? back) && (
            <ItemsReview
              key={open}
              share={(received ?? back)!}
              received={Boolean(received)}
              onClose={() => setOpen(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={linking !== null}
        onOpenChange={(next) => !next && setLinking(null)}
      >
        <DialogContent className="w-[95vw] max-w-md">
          <DialogHeader>
            <DialogTitle>{t('linkTitle')}</DialogTitle>
            <DialogDescription>{t('linkText')}</DialogDescription>
          </DialogHeader>
          {linking && (
            <ShareLink
              invite={{ kind: 'items', itemsId: linking }}
              message={(link) => t('linkMessage', { link })}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}

const sum = (items: { amount: number }[]) =>
  items.reduce((total, { amount }) => total + amount, 0)

function statusOf(
  { status, seen, applied, count }: Sent,
  t: ReturnType<typeof useTranslations<'SharedItems'>>,
) {
  if (status === 'applied') return t('statusApplied', { applied, count })
  if (status === 'declined') return t('statusDeclined')
  return t(seen ? 'statusSeen' : 'statusSent')
}

function Note({ text }: { text: string }) {
  return (
    <p className="w-fit max-w-full whitespace-pre-wrap break-words rounded-2xl rounded-tl-sm bg-primary/15 px-4 py-2 text-sm">
      {text}
    </p>
  )
}
