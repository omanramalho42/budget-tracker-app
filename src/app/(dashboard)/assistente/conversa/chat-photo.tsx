'use client'

import { useState } from 'react'
import { FileImage } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

/** Foto anexada. HEIC fora do Safari é lido, mas o navegador não mostra. */
export function ChatPhoto({
  src,
  className,
}: {
  src: string
  className?: string
}) {
  const t = useTranslations('Monny')
  const [broken, setBroken] = useState(false)
  return broken ? (
    <span
      role="img"
      aria-label={t('photoSent')}
      className={cn('grid place-items-center bg-muted', className)}
    >
      <FileImage aria-hidden className="size-6 text-muted-foreground" />
    </span>
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={t('photoSent')}
      onError={() => setBroken(true)}
      className={cn('bg-muted object-cover', className)}
    />
  )
}
