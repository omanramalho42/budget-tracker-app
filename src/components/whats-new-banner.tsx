'use client'

import React, { useEffect, useRef, useState } from 'react'
import Image from 'next/image'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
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
} from 'lucide-react'

// Change the campaign id to show a future announcement once per browser.
const CAMPAIGN_ID = '2026-12-extracao-contas-exportacao'
const STORAGE_KEY = `@monny-announcement-seen:${CAMPAIGN_ID}`
const AUTO_HIDE_MS = 12_000

const FEATURES = [
  {
    icon: CreditCard,
    title: 'Importar fatura do cartão',
    description:
      'Envie a fatura mensal (fotos ou o PDF do banco, de qualquer tamanho). A IA lista cada lançamento, separa parcelas e assinaturas e não duplica o que já foi importado.',
  },
  {
    icon: ReceiptText,
    title: 'Itens do cupom fiscal',
    description:
      'Ao escanear uma nota de mercado, cada item vem com quantidade e valor, somados e conferidos com o total. Dá para comparar preços dos itens.',
  },
  {
    icon: Landmark,
    title: 'Várias contas bancárias',
    description:
      'Cadastre Bradesco, Santander, cartões e carteiras, cada um com saldo, limite de crédito e moeda. Filtre o painel por conta.',
  },
  {
    icon: ListChecks,
    title: 'Revisão com filtros',
    description:
      'Na importação, filtre por selecionados, sem categoria, recorrentes, parcelados ou possíveis duplicadas e aplique categorias em lote.',
  },
  {
    icon: Share2,
    title: 'Exportar e compartilhar',
    description:
      'Exporte transações ou itens selecionados em planilha ou PDF e compartilhe por e-mail ou WhatsApp.',
  },
  {
    icon: CalendarRange,
    title: 'Período de até 1 ano',
    description:
      'O seletor de datas aceita até 12 meses e o filtro escolhido fica salvo para a próxima visita.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Histórico mais prático',
    description:
      'Paginação ajustável e ações em lote nas transações do histórico.',
  },
]

export function WhatsNewBanner() {
  const [visible, setVisible] = useState(false)
  const [entered, setEntered] = useState(false)
  const [tooltipOpen, setTooltipOpen] = useState(false)
  const [open, setOpen] = useState(false)
  const startedThisMount = useRef(false)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!startedThisMount.current) {
      try {
        if (localStorage.getItem(STORAGE_KEY)) return
        localStorage.setItem(STORAGE_KEY, '1')
      } catch {
        // A private browsing session may not allow persistent storage.
      }
      startedThisMount.current = true
    }
    setVisible(true)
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
  }, [])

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
        <div className={`fixed bottom-0 left-3 z-40 w-36 origin-bottom motion-safe:transition-[transform,opacity] motion-safe:duration-700 motion-safe:ease-out sm:left-6 sm:w-44 ${entered ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'}`}>
          <Tooltip open={tooltipOpen} onOpenChange={setTooltipOpen}>
            <TooltipTrigger asChild>
              <button type="button" onClick={() => { if (hideTimer.current) clearTimeout(hideTimer.current); setTooltipOpen(false); setVisible(false); setOpen(true) }} onMouseEnter={() => setTooltipOpen(true)} onMouseLeave={() => setTooltipOpen(false)} onFocus={() => setTooltipOpen(true)} onBlur={() => setTooltipOpen(false)} aria-label="Monny: ver novidades desta atualização" className="relative block w-full cursor-pointer rounded-t-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400">
                <Image src="/monny/whats-new.png" alt="" aria-hidden="true" width={176} height={176} className="h-auto w-full" priority />
                <Badge className="absolute right-0 top-3 gap-1 border border-violet-200/40 bg-violet-600 px-2 py-1 text-[11px] text-white shadow-lg shadow-violet-950/40"><Sparkles className="size-3" aria-hidden="true" /> Novidade</Badge>
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={4}>Toque no Monny para ver o que mudou</TooltipContent>
          </Tooltip>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] w-[95vw] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" /> Novidades
            </DialogTitle>
            <DialogDescription>
              O que chegou nesta atualização do app.
            </DialogDescription>
          </DialogHeader>

          <ul className="flex flex-col gap-4">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <li key={title} className="flex gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="text-sm text-muted-foreground">{description}</p>
                </div>
              </li>
            ))}
          </ul>

          <DialogFooter>
            <Button onClick={dismiss}>Entendi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
