'use client'

import { useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'

const CLOSED_KEY = 'receivable-guide-closed'

/** O botão citado em cada passo usa o texto dele, para os dois não divergirem. */
const STEPS = [
  { id: 'add', art: 'cadastrar', button: 'newReceivable' },
  { id: 'invite', art: 'convidar', button: 'invite.invited' },
  { id: 'accept', art: 'aceitar' },
  { id: 'day', art: 'lembrar' },
  { id: 'received', art: 'receber', button: 'received' },
] as const

const bold = (chunks: ReactNode) => (
  <strong className="font-medium text-foreground">{chunks}</strong>
)

function wasClosed() {
  try {
    return localStorage.getItem(CLOSED_KEY) !== null
  } catch {
    return false
  }
}

/** Passo a passo de "Me devem": aberto até o primeiro convite ou até fechar. */
export function ReceivableGuide({ invited }: { invited: boolean }) {
  const t = useTranslations('ReceivableGuide')
  const tReminders = useTranslations('Reminders')
  const [open, setOpen] = useState(() => !invited && !wasClosed())
  const toggle = (next: boolean) => {
    setOpen(next)
    try {
      if (next) localStorage.removeItem(CLOSED_KEY)
      else localStorage.setItem(CLOSED_KEY, '1')
    } catch {
      // sem armazenamento, só não lembra a escolha
    }
  }

  return (
    <Collapsible
      open={open}
      onOpenChange={toggle}
      className="rounded-lg border bg-muted/40"
    >
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="group h-auto min-h-11 w-full justify-between gap-3 whitespace-normal px-4 text-left"
        >
          {t('title')}
          <ChevronDown
            aria-hidden
            className="h-4 w-4 shrink-0 transition-transform group-data-[state=open]:rotate-180"
          />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-4 px-4 pb-4 pt-2 text-sm text-muted-foreground">
        {/* no celular os passos deslizam para o lado, com o próximo à vista */}
        <ol className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0 lg:pb-0">
          {STEPS.map((step, index) => (
            <li
              key={step.id}
              className="w-[78%] max-w-72 shrink-0 snap-start space-y-3 lg:w-auto lg:max-w-none"
            >
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/monny/passos/${step.art}.webp`}
                  alt=""
                  width={640}
                  height={480}
                  className="h-auto w-full rounded-lg"
                />
                <span
                  aria-hidden
                  className="absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground ring-2 ring-white"
                >
                  {index + 1}
                </span>
              </div>
              <div className="min-w-0 space-y-1">
                <p className="font-medium text-foreground">
                  {t(`${step.id}Title`)}
                </p>
                <p>
                  {t.rich(`${step.id}Text`, {
                    b: bold,
                    button: 'button' in step ? tReminders(step.button) : '',
                  })}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <p className="border-t pt-3">
          {t.rich('direct', { b: bold, button: tReminders('message') })}
        </p>
      </CollapsibleContent>
    </Collapsible>
  )
}
