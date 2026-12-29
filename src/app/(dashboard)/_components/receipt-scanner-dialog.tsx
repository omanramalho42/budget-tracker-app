'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import {
  Camera,
  ImageIcon,
  Loader2,
  ReceiptText,
  RotateCcw,
  ScanLine,
  Store,
  X,
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import React, { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { usePlanGate } from '@/components/plans/plans-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useMoney } from '@/hooks/use-money'
import { formatCnpj } from '@/lib/cnpj'
import { prepareUploads } from '@/lib/compress-image'
import { featureCredits } from '@/lib/plan-catalog'
import { scanDocument } from '@/lib/scan-document'
import { playUiSound } from '@/lib/ui-sounds'
import { usePlanErrorToast } from '@/lib/use-plan-error'
import { cn } from '@/lib/utils'

import type { uploadAndScanReceipt } from '../transactions/_actions/upload-file'
import styles from './receipt-scanner.module.css'

export type ScannedReceipt = Awaited<ReturnType<typeof uploadAndScanReceipt>>

/** "AAAA-MM-DD" no fuso da pessoa. Null se a IA não leu uma data de verdade. */
export function receiptDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return Number.isNaN(date.getTime()) ? null : date
}

// proporção do recibo de exemplo, antes de existir uma foto
const SAMPLE_RATIO = 0.62
// tempo para a foto acender inteira antes de virar cartão
const READ_MS = 600

type Photo = { file: File; url: string }
type Stage = 'pick' | 'ready' | 'scanning' | 'read' | 'done'

/** Recibo de mentira que mostra onde a foto vai aparecer. */
function SampleReceipt() {
  return (
    <div
      aria-hidden
      className="absolute inset-0 flex flex-col justify-between rounded-md bg-gradient-to-b from-foreground/15 to-foreground/5 p-[11%]"
    >
      <ReceiptText className="mx-auto size-8 shrink-0 text-foreground/50" />
      <span className="mx-auto h-1.5 w-1/2 rounded-full bg-foreground/25" />
      <span className="border-t border-dashed border-foreground/20" />
      {['w-1/2', 'w-2/5', 'w-3/5', 'w-1/3'].map((width) => (
        <span key={width} className="flex justify-between">
          <span className={cn('h-1.5 rounded-full bg-foreground/15', width)} />
          <span className="h-1.5 w-1/6 rounded-full bg-foreground/15" />
        </span>
      ))}
      <span className="border-t border-dashed border-foreground/20" />
      <span className="flex justify-between">
        <span className="h-2.5 w-1/4 rounded-full bg-foreground/30" />
        <span className="h-2.5 w-1/3 rounded-full bg-foreground/30" />
      </span>
    </div>
  )
}

function ReceiptCard({
  receipt,
  photo,
}: {
  receipt: ScannedReceipt
  photo: Photo
}) {
  const t = useTranslations('ReceiptScanner')
  const locale = useLocale()
  const money = useMoney()
  const date = receiptDate(receipt.date)
  // as linhas entram em cascata; numa nota longa, o resto entra junto
  const delay = (index: number) =>
    ({ '--i': Math.min(index, 10) }) as React.CSSProperties

  return (
    <div className="space-y-3">
      <div
        className={cn(styles.card, 'rounded-2xl border bg-card p-4 text-sm')}
      >
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground/10">
            <Store className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold">
              {receipt.merchant || receipt.description || t('unknownStore')}
            </p>
            {receipt.cnpj && (
              <p className="truncate text-xs text-muted-foreground">
                CNPJ {formatCnpj(receipt.cnpj)}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 flex justify-between gap-3 border-t border-dashed pt-4">
          <span className="font-medium">
            {date
              ? date.toLocaleDateString(locale, { dateStyle: 'medium' })
              : t('noDate')}
          </span>
          <span className="text-muted-foreground">
            {t('items', { count: receipt.items.length })}
          </span>
        </div>

        {receipt.items.length > 0 && (
          <ul className="mt-4 space-y-2.5 border-t border-dashed pt-4">
            {receipt.items.map((item, index) => (
              <li
                key={index}
                className={cn(styles.line, 'flex justify-between gap-3')}
                style={delay(index)}
              >
                <span className="min-w-0 break-words">
                  {item.name}
                  {item.quantity !== 1 && (
                    <span className="text-muted-foreground">
                      {' '}
                      × {item.quantity.toLocaleString(locale)}
                    </span>
                  )}
                </span>
                <span className="shrink-0 tabular-nums">
                  {money.format(item.totalPrice)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div
          className={cn(
            styles.line,
            'mt-4 flex items-baseline justify-between gap-3 border-t border-dashed pt-4',
          )}
          style={delay(receipt.items.length)}
        >
          <span className="font-semibold">{t('total')}</span>
          <span className="text-2xl font-bold tabular-nums tracking-tight">
            {money.format(receipt.amount)}
          </span>
        </div>
        {!receipt.amount && (
          <p className="mt-2 text-xs text-muted-foreground">{t('noTotal')}</p>
        )}
      </div>

      <div
        className={cn(
          styles.line,
          'flex items-center gap-3 rounded-2xl border bg-card p-3 text-sm',
        )}
        style={delay(receipt.items.length + 1)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo.url}
          alt=""
          className="size-10 shrink-0 rounded-lg bg-foreground/10 object-cover"
        />
        <div>
          <p className="font-medium">{t('originalPhoto')}</p>
          <p className="text-xs text-muted-foreground">{t('photoAttached')}</p>
        </div>
      </div>
    </div>
  )
}

/** Lê a foto de um recibo com IA e mostra o resultado antes de usar. */
export default function ReceiptScannerDialog({
  trigger,
  onApply,
}: {
  trigger: React.ReactNode
  onApply: (receipt: ScannedReceipt) => void
}) {
  const t = useTranslations('ReceiptScanner')
  const tCommon = useTranslations('Common')
  const tUploads = useTranslations('Uploads')
  const tScan = useTranslations('ScanDocument')
  const showError = usePlanErrorToast()
  const allowed = usePlanGate()

  const [open, setOpen] = useState(false)
  const [stage, setStage] = useState<Stage>('pick')
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [ratio, setRatio] = useState(SAMPLE_RATIO)
  // HEIC fora do Safari: a IA lê, mas o navegador não mostra
  const [unviewable, setUnviewable] = useState(false)
  const [message, setMessage] = useState('')
  const [receipt, setReceipt] = useState<ScannedReceipt | null>(null)

  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  // no computador não há câmera traseira: o botão central abre os arquivos
  const touch = useMediaQuery('(pointer: coarse)')

  const busy = stage === 'scanning' || stage === 'read'

  useEffect(() => {
    if (!photo) return
    return () => URL.revokeObjectURL(photo.url)
  }, [photo])

  useEffect(() => {
    if (stage !== 'read') return
    const timer = setTimeout(() => setStage('done'), READ_MS)
    return () => clearTimeout(timer)
  }, [stage])

  function reset() {
    setStage('pick')
    setPhoto(null)
    setRatio(SAMPLE_RATIO)
    setUnviewable(false)
    setReceipt(null)
  }

  function choose(file: File | undefined) {
    if (!file || busy) return
    if (!file.type.startsWith('image/')) {
      toast.error(t('onlyImages'), { position: 'top-center' })
      return
    }
    reset()
    setPhoto({ file, url: URL.createObjectURL(file) })
    setStage('ready')
  }

  async function scan() {
    if (!photo || busy) return
    setMessage(t('preparingImage'))
    setStage('scanning')
    try {
      // reduz fotos grandes antes de enviar
      const prepared = await prepareUploads([photo.file], tUploads)
      if ('error' in prepared) {
        toast.error(prepared.error, { position: 'top-center' })
        setStage('ready')
        return
      }
      const formData = new FormData()
      formData.append('file', prepared.files[0])
      const result = await scanDocument<ScannedReceipt>(
        'receipt',
        formData,
        setMessage,
        tScan,
      )
      playUiSound('scan-complete')
      setReceipt(result)
      setMessage(t('items', { count: result.items.length }))
      setStage('read')
    } catch (error) {
      console.error(error)
      // no topo, para não cobrir o botão de tentar de novo
      showError(error, t('failed'), { position: 'top-center' })
      setStage('ready')
    }
  }

  async function handleOpenChange(next: boolean) {
    if (busy || (next && !(await allowed(featureCredits.scan)))) return
    if (next) reset()
    setOpen(next)
  }

  const picker = (
    ref: React.RefObject<HTMLInputElement>,
    capture?: 'environment',
  ) => (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      capture={capture}
      hidden
      onChange={(event) => {
        choose(event.target.files?.[0])
        // permite escolher a mesma foto de novo
        event.target.value = ''
      }}
    />
  )

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogPortal>
        <DialogOverlay />
        {/* sempre escuro, como uma câmera; tela cheia no celular */}
        <DialogPrimitive.Content
          className="dialog-fit-full dark fixed left-1/2 top-1/2 z-50 flex h-[100dvh] w-full -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden bg-background text-foreground outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 sm:h-[min(46rem,94dvh)] sm:max-w-md sm:rounded-3xl sm:border"
          onInteractOutside={(event) => {
            // um toque fora não pode jogar fora uma leitura já paga
            if (stage !== 'pick') event.preventDefault()
          }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            if (stage !== 'done') choose(event.dataTransfer.files[0])
          }}
        >
          {picker(cameraRef, 'environment')}
          {picker(galleryRef)}

          {stage === 'done' && <span aria-hidden className={styles.ring} />}

          <div className="relative grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))]">
            <DialogPrimitive.Close
              disabled={busy}
              className="grid size-10 place-items-center rounded-full bg-foreground/10 transition hover:bg-foreground/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
            >
              <X className="size-5" />
              <span className="sr-only">{tCommon('close')}</span>
            </DialogPrimitive.Close>
            <DialogTitle className="text-base">
              {stage === 'done' ? t('checkTitle') : t('title')}
            </DialogTitle>
            {stage === 'done' && (
              <button
                type="button"
                onClick={reset}
                className="flex h-10 items-center gap-1.5 justify-self-end rounded-full bg-foreground/10 px-3.5 text-sm font-medium transition hover:bg-foreground/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              >
                <RotateCcw className="size-4" />
                {t('retake')}
              </button>
            )}
          </div>

          {stage === 'done' && receipt && photo ? (
            <>
              <DialogDescription className="sr-only">
                {t('checkHint')}
              </DialogDescription>
              <div className="relative min-h-0 flex-1 overflow-y-auto px-4 py-3">
                <ReceiptCard receipt={receipt} photo={photo} />
              </div>
              <div className="relative shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
                <Button
                  type="button"
                  className="h-12 w-full rounded-full bg-foreground text-base font-semibold text-background hover:bg-foreground/90"
                  onClick={() => {
                    onApply(receipt)
                    setOpen(false)
                  }}
                >
                  {t('use')}
                </Button>
              </div>
            </>
          ) : (
            <>
              <DialogDescription asChild>
                <div
                  role="status"
                  className="flex min-h-9 shrink-0 items-center justify-center px-4"
                >
                  <span
                    key={busy ? message : stage}
                    className={cn(
                      styles.message,
                      'flex items-center gap-2 rounded-full bg-foreground/10 px-3.5 py-1.5 text-center text-xs font-medium text-foreground/90',
                    )}
                  >
                    {busy ? (
                      <Loader2 className="size-3.5 shrink-0 animate-spin" />
                    ) : (
                      <span
                        className={cn(
                          'size-1.5 shrink-0 rounded-full',
                          stage === 'ready'
                            ? 'bg-emerald-400'
                            : 'bg-foreground/50',
                        )}
                      />
                    )}
                    {busy
                      ? message
                      : stage === 'ready'
                        ? t('ready')
                        : t('hint')}
                  </span>
                </div>
              </DialogDescription>

              <div className="flex min-h-0 flex-1 px-9 py-7">
                <div
                  className={cn(
                    styles.stage,
                    'flex min-w-0 flex-1 items-center justify-center',
                  )}
                >
                  <div
                    className={cn(
                      styles.frame,
                      stage === 'pick' && styles.waiting,
                      stage === 'scanning' && styles.scanning,
                      stage === 'read' && styles.read,
                    )}
                    style={{ '--ratio': ratio } as React.CSSProperties}
                  >
                    {[0, 1, 2, 3].map((corner) => (
                      <span
                        key={corner}
                        aria-hidden
                        className={styles.corner}
                      />
                    ))}
                    {photo && !unviewable ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={photo.url}
                        alt={t('photoAlt')}
                        className={styles.photo}
                        onLoad={({ currentTarget: image }) =>
                          setRatio(image.naturalWidth / image.naturalHeight)
                        }
                        onError={() => setUnviewable(true)}
                      />
                    ) : (
                      <SampleReceipt />
                    )}
                    {busy && (
                      <>
                        {photo && !unviewable && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={photo.url}
                            alt=""
                            className={cn(styles.photo, styles.lit)}
                          />
                        )}
                        <span aria-hidden className={styles.beam} />
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div
                className={cn(
                  'grid shrink-0 grid-cols-3 items-start px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-xs text-muted-foreground transition-opacity duration-300',
                  busy && 'pointer-events-none opacity-0',
                )}
              >
                {touch || stage === 'ready' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => galleryRef.current?.click()}
                    className="group flex flex-col items-center gap-2 justify-self-start outline-none"
                  >
                    <span className="my-2.5 grid size-12 place-items-center rounded-2xl bg-foreground/10 text-foreground transition group-hover:bg-foreground/20 group-focus-visible:ring-2 group-focus-visible:ring-ring">
                      <ImageIcon className="size-5" />
                    </span>
                    {t('gallery')}
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    stage === 'ready'
                      ? scan()
                      : (touch ? cameraRef : galleryRef).current?.click()
                  }
                  className="group flex flex-col items-center gap-2 justify-self-center font-medium text-foreground outline-none"
                >
                  <span className="grid size-[4.25rem] place-items-center rounded-full border-[3px] border-foreground p-1 group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-4 group-focus-visible:ring-offset-background">
                    <span className="grid size-full place-items-center rounded-full bg-foreground text-background transition group-hover:scale-95 group-active:scale-90 motion-reduce:transform-none">
                      {stage === 'ready' ? (
                        <ScanLine className="size-6" />
                      ) : touch ? (
                        <Camera className="size-6" />
                      ) : (
                        <ImageIcon className="size-6" />
                      )}
                    </span>
                  </span>
                  {stage === 'ready'
                    ? t('scan')
                    : touch
                      ? t('takePhoto')
                      : t('choosePhoto')}
                </button>
                {touch && stage === 'ready' && (
                  <button
                    type="button"
                    onClick={() => cameraRef.current?.click()}
                    className="group flex flex-col items-center gap-2 justify-self-end outline-none"
                  >
                    <span className="my-2.5 grid size-12 place-items-center rounded-2xl bg-foreground/10 text-foreground transition group-hover:bg-foreground/20 group-focus-visible:ring-2 group-focus-visible:ring-ring">
                      <Camera className="size-5" />
                    </span>
                    {t('anotherPhoto')}
                  </button>
                )}
              </div>
              {busy && <span aria-hidden className={styles.flash} />}
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  )
}
