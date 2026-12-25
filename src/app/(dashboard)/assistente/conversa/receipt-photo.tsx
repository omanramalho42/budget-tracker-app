'use client'

import { ImageOff } from 'lucide-react'
import { useState } from 'react'
import { useFormatter, useTranslations } from 'next-intl'

import { receiptPhotoAt } from '@/lib/receipt-photos'

import type { ShownReceipt } from '../../_actions/assistant-chat'

/** Foto de uma nota ou comprovante. O toque abre em tamanho grande. */
export function ReceiptPhoto({ receipt }: { receipt: ShownReceipt }) {
  const t = useTranslations('Monny')
  const format = useFormatter()
  const [broken, setBroken] = useState(false)
  const { url, description, date } = receipt
  return (
    <a
      href={receiptPhotoAt(url, 2000)}
      target="_blank"
      rel="noopener noreferrer"
      className="block w-64 max-w-full overflow-hidden rounded-2xl border bg-card text-sm shadow-sm transition hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
    >
      {broken ? (
        <span className="flex h-40 flex-col items-center justify-center gap-2 px-4 text-center text-muted-foreground">
          <ImageOff aria-hidden className="size-6" />
          {t('receiptBroken')}
        </span>
      ) : (
        <img
          src={receiptPhotoAt(url, 800)}
          alt={t('receiptAlt', { name: description })}
          onError={() => setBroken(true)}
          // altura fixa: a lista não pula quando a foto termina de baixar
          className="h-72 w-full bg-muted object-cover object-top"
        />
      )}
      <span className="block space-y-0.5 px-3 py-2.5">
        <span className="block truncate font-medium">{description}</span>
        <span className="block text-xs text-muted-foreground">
          {format.dateTime(date, { dateStyle: 'short', timeZone: 'UTC' })}
          {' · '}
          {t('receiptOpen')}
        </span>
      </span>
    </a>
  )
}
