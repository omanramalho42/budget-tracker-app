'use client'

import { useTranslations } from 'next-intl'
import React, { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

import {
  ChartColumn,
  PiggyBank,
  ReceiptText,
  Share2,
  ShoppingBag,
  Smartphone,
  Sparkles,
  UsersRound,
} from 'lucide-react'

// Change the campaign id to show a future announcement once per browser.
const CAMPAIGN_ID = '2026-12-registrar-compra'
const STORAGE_KEY = `@monny-announcement-seen:${CAMPAIGN_ID}`
const AUTO_HIDE_MS = 12_000

const FEATURES = [
  { icon: ShoppingBag, title: 'purchase', description: 'purchaseText' },
  { icon: Share2, title: 'items', description: 'itemsText' },
  { icon: Smartphone, title: 'tap', description: 'tapText' },
  { icon: UsersRound, title: 'friends', description: 'friendsText' },
  { icon: PiggyBank, title: 'together', description: 'togetherText' },
  { icon: ReceiptText, title: 'split', description: 'splitText' },
  { icon: ChartColumn, title: 'charts', description: 'chartsText' },
] as const

export function WhatsNewBanner() {
  const t = useTranslations('WhatsNewBanner')
  const [visible, setVisible] = useState(false)
  const [imageReady, setImageReady] = useState(false)
  const [entered, setEntered] = useState(false)
  const [tooltipOpen, setTooltipOpen] = useState(false)
  const [open, setOpen] = useState(false)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY)) return
    } catch {
      // A private browsing session may not allow persistent storage.
    }
    setVisible(true)
  }, [])

  // The countdown and the "seen" mark wait for the image: on a slow connection
  // the notice would otherwise leave before Monny shows up, and never return.
  useEffect(() => {
    if (!imageReady) return
    try {
      localStorage.setItem(STORAGE_KEY, '1')
    } catch {
      // Without storage, the notice shows again on the next visit.
    }
    const enter = setTimeout(() => setEntered(true), 180)
    const showTip = setTimeout(() => setTooltipOpen(true), 1100)
    const hideTip = setTimeout(() => setTooltipOpen(false), 5200)
    hideTimer.current = setTimeout(() => {
      setEntered(false)
      setTooltipOpen(false)
      setTimeout(() => setVisible(false), 700)
    }, AUTO_HIDE_MS)
    return () => {
      clearTimeout(enter)
      clearTimeout(showTip)
      clearTimeout(hideTip)
      if (hideTimer.current) clearTimeout(hideTimer.current)
    }
  }, [imageReady])

  const dismiss = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current)
    setTooltipOpen(false)
    setEntered(false)
    setVisible(false)
    setOpen(false)
  }

  return (
    <>
      {visible && (
        <div
          data-monny-news
          className={`fixed bottom-0 left-3 z-40 w-36 origin-bottom motion-safe:transition-[transform,opacity] motion-safe:duration-700 motion-safe:ease-out sm:left-6 sm:w-44 ${entered ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'} ${imageReady ? '' : 'invisible'}`}
        >
          <Tooltip open={tooltipOpen} onOpenChange={setTooltipOpen}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => {
                  if (hideTimer.current) clearTimeout(hideTimer.current)
                  setTooltipOpen(false)
                  setVisible(false)
                  setOpen(true)
                }}
                onMouseEnter={() => setTooltipOpen(true)}
                onMouseLeave={() => setTooltipOpen(false)}
                onFocus={() => setTooltipOpen(true)}
                onBlur={() => setTooltipOpen(false)}
                aria-label={t('open')}
                className="relative block w-full cursor-pointer rounded-t-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
              >
                <Image
                  src="/monny/whats-new.webp"
                  alt=""
                  aria-hidden="true"
                  width={176}
                  height={176}
                  className="h-auto w-full"
                  priority
                  onLoad={() => setImageReady(true)}
                  onError={() => setVisible(false)}
                />
                <Badge className="absolute right-0 top-3 gap-1 border border-violet-200/40 bg-violet-600 px-2 py-1 text-[11px] text-white shadow-lg shadow-violet-950/40">
                  <Sparkles className="size-3" aria-hidden="true" /> {t('new')}
                </Badge>
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={4}>
              {t('tapMonny')}
            </TooltipContent>
          </Tooltip>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] w-[95vw] max-w-lg overflow-y-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/monny/passos/toque-android.webp"
            alt=""
            width={640}
            height={480}
            className="aspect-[8/5] h-auto w-full rounded-xl object-cover"
          />
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" /> {t('whatsNew')}
            </DialogTitle>
            <DialogDescription>
              {t('whatArrivedInThisAppUpdate')}
            </DialogDescription>
          </DialogHeader>

          <ul className="flex flex-col gap-4">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <li key={title} className="flex gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium">{t(title)}</p>
                  <p className="text-sm text-muted-foreground">
                    {t(description)}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <DialogFooter className="gap-2 sm:space-x-0">
            <Button variant="outline" onClick={dismiss}>
              {t('gotIt')}
            </Button>
            <Button asChild>
              <Link href="/configuracoes#toque-nas-costas" onClick={dismiss}>
                {t('setUpTap')}
              </Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
