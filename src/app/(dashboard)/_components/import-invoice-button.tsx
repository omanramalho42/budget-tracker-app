'use client'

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
  return (
    <div className="col-span-full flex min-w-0 items-center gap-1">
      <ImportInvoiceDialog
        trigger={
          <Button
            variant={'outline'}
            className="flex-1 border-violet-500 bg-violet-950 text-white hover:bg-violet-900 hover:text-white sm:flex-none"
          >
            Importar fatura 💳
          </Button>
        }
      />
      <Tooltip delayDuration={100}>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label="Como funciona a importação de fatura"
            className="rounded-full p-1 text-muted-foreground hover:text-foreground"
          >
            <InfoIcon className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent
          side="bottom"
          className="max-w-80 space-y-2 p-3 text-left"
        >
          <p className="font-semibold">Como funciona</p>
          <ol className="list-decimal space-y-1 pl-4 text-xs">
            <li>
              Escolha o cartão (conta) e envie a fatura mensal: fotos de cada
              página ou o PDF do banco, de qualquer tamanho.
            </li>
            <li>
              A IA lê cada lançamento e separa compras avulsas, parcelas (ex.:
              3/10) e assinaturas recorrentes.
            </li>
            <li>
              Revise a lista, ajuste as categorias e desmarque o que não quiser.
            </li>
            <li>
              Cada lançamento vira uma despesa individual, para você acompanhar
              uma a uma.
            </li>
          </ol>
          <p className="text-xs text-muted-foreground">
            Pode enviar a mesma fatura de novo ou faturas que se sobrepõem: o
            que já foi importado é reconhecido e não é duplicado.
          </p>
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
