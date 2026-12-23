'use client'

import React from 'react'

import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'

import ImportInvoiceDialog from './import-invoice-dialog'

import { FileUp, InfoIcon } from 'lucide-react'

// Botão "Importar fatura" do painel, com um tooltip que explica a ferramenta
export default function ImportInvoiceButton() {
  return (
    <div className="col-span-full flex min-w-0 items-center gap-1">
      <ImportInvoiceDialog
        trigger={
          <Button
            variant={'outline'}
            className="min-h-11 flex-1 gap-2 rounded-xl px-3 sm:flex-none"
          >
            <FileUp aria-hidden="true" className="size-4" />
            Importar fatura
          </Button>
        }
      />
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Como funciona a importação de fatura"
            className="size-11 shrink-0 rounded-xl text-muted-foreground hover:text-foreground"
          >
            <InfoIcon aria-hidden="true" className="size-5" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          side="bottom"
          aria-label="Como funciona a importação de fatura"
          className="w-80 max-w-[calc(100vw-2rem)] space-y-2 p-4 text-left"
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
        </PopoverContent>
      </Popover>
    </div>
  )
}
