'use client'

import { useTranslations } from 'next-intl'
import React from 'react'

import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'

import ImportInvoiceDialog from './import-invoice-dialog'

import { FileUp, InfoIcon } from 'lucide-react'

// Botão "Importar fatura" do painel, com um tooltip que explica a ferramenta
export default function ImportInvoiceButton() {
  const t = useTranslations('ImportInvoiceButton')
  return (
    <div className="col-span-full flex min-w-0 items-stretch overflow-hidden rounded-xl border border-border/80 bg-card/70 shadow-sm transition-colors hover:border-orange-500/40 hover:bg-accent min-[360px]:col-span-1">
      <ImportInvoiceDialog
        trigger={
          <Button
            variant="ghost"
            className="min-h-11 flex-1 justify-center gap-2 rounded-none px-4 font-medium hover:bg-transparent"
          >
            <FileUp aria-hidden="true" className="size-4 text-violet-400" />
            {t('importStatement')}
          </Button>
        }
      />
      <Tooltip delayDuration={100}>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={t('howStatementImportWorks')}
            className="grid min-h-11 w-9 place-items-center border-l border-border/80 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          >
            <InfoIcon aria-hidden="true" className="size-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent
          side="bottom"
          className="max-w-80 space-y-2 p-3 text-left"
        >
          <p className="font-semibold">{t('howItWorks')}</p>
          <ol className="list-decimal space-y-1 pl-4 text-xs">
            <li>{t('chooseTheCardAccountAndUpload')}</li>
            <li>{t('aiReadsEachEntryAndSeparates')}</li>
            <li>{t('reviewTheListAdjustTheCategories')}</li>
            <li>{t('eachEntryBecomesItsOwnExpense')}</li>
          </ol>
          <p className="text-xs text-muted-foreground">
            {t('youCanUploadTheSameStatement')}
          </p>
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
