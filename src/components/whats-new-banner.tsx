'use client'

import { useTranslations } from 'next-intl'
import React, { useEffect, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

import {
  CalendarRange,
  CreditCard,
  FileSpreadsheet,
  Landmark,
  ListChecks,
  ReceiptText,
  Share2,
  Sparkles,
  X,
} from 'lucide-react'

// Troque a versão ao anunciar novidades novas: quem já fechou o aviso
// anterior volta a ver o banner.
const STORAGE_KEY = '@whats-new-dismissed'
const RELEASE = '2026-12-extracao-contas-exportacao'

const FEATURES = [
  {
    icon: CreditCard,
    title: 'importYourCardStatement' as const,
    description:
      'uploadTheMonthlyStatementPhotosOr' as const,
  },
  {
    icon: ReceiptText,
    title: 'receiptItems' as const,
    description:
      'whenYouScanAGroceryReceipt' as const,
  },
  {
    icon: Landmark,
    title: 'multipleBankAccounts' as const,
    description:
      'addBanksCardsAndWalletsEach' as const,
  },
  {
    icon: ListChecks,
    title: 'reviewWithFilters' as const,
    description:
      'whenImportingFilterBySelectedUncategorized' as const,
  },
  {
    icon: Share2,
    title: 'exportAndShare' as const,
    description:
      'exportTransactionsOrSelectedItemsAs' as const,
  },
  {
    icon: CalendarRange,
    title: 'periodsOfUpTo1Year' as const,
    description:
      'theDatePickerAcceptsUpTo' as const,
  },
  {
    icon: FileSpreadsheet,
    title: 'handierHistory' as const,
    description:
      'adjustablePaginationAndBulkActionsOn' as const,
  },
]

export function WhatsNewBanner() {
  const t = useTranslations('WhatsNewBanner')
  // só aparece depois de ler o localStorage, para não piscar no carregamento
  const [visible, setVisible] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    try {
      setVisible(localStorage.getItem(STORAGE_KEY) !== RELEASE)
    } catch {
      setVisible(true)
    }
  }, [])

  const dismiss = () => {
    try {
      localStorage.setItem(STORAGE_KEY, RELEASE)
    } catch {
      // navegação privada sem storage: só esconde nesta visita
    }
    setVisible(false)
    setOpen(false)
  }

  if (!visible) return null

  return (
    <>
      <div className="sticky top-0 z-50 w-full border-b bg-primary/10 backdrop-blur supports-[backdrop-filter]:bg-primary/10">
        <div className="mx-auto flex w-full max-w-screen-2xl items-center gap-2 px-4 py-2 text-sm sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex min-w-0 flex-1 items-center gap-2 text-left hover:underline"
          >
            <Badge className="shrink-0 gap-1">
              <Sparkles className="h-3 w-3" /> {t('new')}
            </Badge>
            <span className="truncate">
              {t('statementImportMultipleAccountsExportsAnd')}{' '}
              <span className="font-medium">{t('seeWhatChanged')}</span>
            </span>
          </button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            aria-label={t('dismissTheWhatsNewNotice')}
            onClick={dismiss}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] w-[95vw] max-w-lg overflow-y-auto">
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

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t('seeLater')}
            </Button>
            <Button onClick={dismiss}>{t('gotItDontShowAgain')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
