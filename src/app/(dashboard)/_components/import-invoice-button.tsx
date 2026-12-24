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

import { InfoIcon } from 'lucide-react'

// Botão "Importar fatura" do painel, com um tooltip que explica a ferramenta
export default function ImportInvoiceButton() {
  const t = useTranslations('ImportInvoiceButton')
  return (
    <div className="col-span-full flex min-w-0 items-center gap-1">
      <ImportInvoiceDialog
        trigger={
          <Button
            variant={'outline'}
            className="flex-1 border-violet-500 bg-violet-950 text-white hover:bg-violet-900 hover:text-white sm:flex-none"
          >
            {t('importStatement')}
          </Button>
        }
      />
      <Tooltip delayDuration={100}>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={t('howStatementImportWorks')}
            className="rounded-full p-1 text-muted-foreground hover:text-foreground"
          >
            <InfoIcon className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent
          side="bottom"
          className="max-w-80 space-y-2 p-3 text-left"
        >
          <p className="font-semibold">{t('howItWorks')}</p>
          <ol className="list-decimal space-y-1 pl-4 text-xs">
            <li>
              {t('chooseTheCardAccountAndUpload')}
            </li>
            <li>
              {t('aiReadsEachEntryAndSeparates')}
            </li>
            <li>
              {t('reviewTheListAdjustTheCategories')}
            </li>
            <li>
              {t('eachEntryBecomesItsOwnExpense')}
            </li>
          </ol>
          <p className="text-xs text-muted-foreground">
            {t('youCanUploadTheSameStatement')}
          </p>
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
