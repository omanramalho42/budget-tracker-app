'use client'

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
              <Sparkles className="h-3 w-3" /> Novidade
            </Badge>
            <span className="truncate">
              Importação de fatura, várias contas, exportação e mais.{' '}
              <span className="font-medium">Ver o que mudou</span>
            </span>
          </button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            aria-label="Fechar aviso de novidades"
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

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Ver depois
            </Button>
            <Button onClick={dismiss}>Entendi, não mostrar mais</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
