'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera, FileText, ReceiptText, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'
import type { ProofKind } from '@/schema/wish'

import { PROOF_FILES } from './use-proof-upload'

function FileInput({
  inputRef,
  accept,
  label,
  onPick,
}: {
  inputRef: React.RefObject<HTMLInputElement>
  accept: string
  label: string
  onPick: (file: File) => void
}) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept={accept}
      aria-label={label}
      hidden
      onChange={(event) => {
        const file = event.target.files?.[0]
        if (file) onPick(file)
        // permite escolher o mesmo arquivo de novo
        event.target.value = ''
      }}
    />
  )
}

/** Foto do produto, com prévia. `current` é a que já estava guardada. */
export function ProductPhotoField({
  file,
  current,
  onPick,
}: {
  file: File | null
  current?: string | null
  onPick: (file: File) => void
}) {
  const t = useTranslations('Wishes')
  const ref = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [broken, setBroken] = useState(false)
  useEffect(() => {
    setBroken(false)
    if (!file) return setPreview(null)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  const shown = preview ?? current
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl border bg-muted text-muted-foreground">
        {shown && !broken ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shown}
            alt=""
            referrerPolicy="no-referrer"
            // HEIC fora do Safari: guarda, mas o navegador não mostra
            onError={() => setBroken(true)}
            className="size-full object-cover"
          />
        ) : (
          <Camera aria-hidden className="size-7" strokeWidth={1.5} />
        )}
      </span>
      <Button
        type="button"
        variant="outline"
        className="h-11"
        onClick={() => ref.current?.click()}
      >
        {t(shown ? 'changePhoto' : 'productPhoto')}
      </Button>
      <FileInput
        inputRef={ref}
        accept="image/*"
        label={t('productPhoto')}
        onPick={onPick}
      />
    </div>
  )
}

/** Nota ou recibo escolhido antes de salvar. */
export function ProofField({
  kind,
  file,
  saved,
  onChange,
}: {
  kind: ProofKind
  file: File | null
  /** A leitura da nota já guardou a foto. */
  saved?: boolean
  onChange: (file: File | null) => void
}) {
  const t = useTranslations('Wishes')
  const ref = useRef<HTMLInputElement>(null)
  const Icon = kind === 'invoice' ? FileText : ReceiptText
  return (
    <div className="flex min-w-0 items-center gap-1">
      <Button
        type="button"
        variant="outline"
        className="h-auto min-h-11 min-w-0 flex-1 justify-start gap-2 px-3 py-1.5"
        onClick={() => ref.current?.click()}
      >
        <Icon aria-hidden className="size-4 shrink-0" />
        <span className="min-w-0 text-left">
          <span className="block">{t(kind)}</span>
          {(file || saved) && (
            <span className="block truncate text-xs font-normal text-muted-foreground">
              {file ? file.name : t('fromScan')}
            </span>
          )}
        </span>
      </Button>
      {file && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11 shrink-0"
          aria-label={t('removeFile', { name: t(kind) })}
          onClick={() => onChange(null)}
        >
          <X aria-hidden className="size-4" />
        </Button>
      )}
      <FileInput
        inputRef={ref}
        accept={PROOF_FILES}
        label={t(kind)}
        onPick={onChange}
      />
    </div>
  )
}
