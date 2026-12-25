'use client'

import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'

/** Destaque dos textos dos passos, para o `<b>` das traduções. */
export const guideBold = (chunks: ReactNode) => (
  <strong className="font-medium text-foreground">{chunks}</strong>
)

/** Quadro que abre e fecha com um passo a passo ilustrado. */
export function StepGuide({
  title,
  open,
  onOpenChange,
  children,
}: {
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}) {
  return (
    <Collapsible
      open={open}
      onOpenChange={onOpenChange}
      className="rounded-lg border bg-muted/40"
    >
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="group h-auto min-h-11 w-full justify-between gap-3 whitespace-normal px-4 text-left"
        >
          {title}
          <ChevronDown
            aria-hidden
            className="h-4 w-4 shrink-0 transition-transform group-data-[state=open]:rotate-180"
          />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-4 px-4 pb-4 pt-2 text-sm text-muted-foreground">
        {children}
      </CollapsibleContent>
    </Collapsible>
  )
}

export type GuideStep = {
  /** Ilustração em /public/monny/passos. */
  art: string
  title: string
  text: ReactNode
}

/** Os passos lado a lado; no celular deslizam, com o próximo à vista. */
export function GuideSteps({
  steps,
  className,
}: {
  steps: GuideStep[]
  /** Quantas colunas cabem na tela larga. */
  className: string
}) {
  return (
    <ol
      className={cn(
        '-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:overflow-visible lg:px-0 lg:pb-0',
        className,
      )}
    >
      {steps.map((step, index) => (
        <li
          key={step.art}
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
            <p className="font-medium text-foreground">{step.title}</p>
            <p>{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
