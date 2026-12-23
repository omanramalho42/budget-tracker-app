'use client'

import { useTranslations } from 'next-intl'
import React from 'react'

import { Nfc } from 'lucide-react'

import { cn } from '@/lib/utils'
import { padDay } from '@/lib/credit-card'

interface CreditCardVisualProps {
  name: string
  color: string
  // texto principal (ex.: limite disponível já formatado)
  amount: string
  amountLabel: string
  // linha de baixo (ex.: limite total)
  secondary?: string
  secondaryLabel?: string
  closingDay?: number | null
  dueDay?: number | null
  // 0 a 1: quanto do limite está em uso
  usage?: number | null
  // mostra um segundo cartão atrás e o brilho colorido (pré-visualização)
  stacked?: boolean
  className?: string
}

// Cartão escuro com acabamento de vidro e a cor do cartão como destaque.
export function CreditCardVisual({
  name,
  color,
  amount,
  amountLabel,
  secondary,
  secondaryLabel,
  closingDay,
  dueDay,
  usage,
  stacked,
  className,
}: CreditCardVisualProps) {
  const t = useTranslations('CreditCardVisual')
  return (
    <div className={cn('relative w-full', stacked && 'pt-4', className)}>
      {stacked && (
        <>
          {/* brilho colorido atrás do cartão */}
          <div
            aria-hidden
            className="pointer-events-none absolute -left-6 top-6 h-24 w-20 rotate-12 rounded-2xl opacity-60 blur-2xl"
            style={{ backgroundColor: color }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-6 bottom-2 h-24 w-20 -rotate-12 rounded-2xl opacity-50 blur-2xl"
            style={{ backgroundColor: color }}
          />
          {/* segundo cartão aparecendo atrás */}
          <div
            aria-hidden
            className="absolute inset-x-6 top-0 h-10 rounded-t-2xl"
            style={{ backgroundColor: color }}
          />
        </>
      )}

      <div
        className="relative aspect-[1.586] w-full overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-zinc-800 via-zinc-900 to-black p-5 text-white shadow-xl shadow-black/30"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {/* reflexo e recorte decorativo */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-10 -right-10 h-40 w-40 rounded-3xl border border-white/10"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full opacity-25 blur-3xl"
          style={{ backgroundColor: color }}
        />

        <div className="relative flex h-full flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <Chip />
              <Nfc className="h-5 w-5 text-white/50" />
            </div>
            <div className="min-w-0 text-right text-[10px] uppercase leading-tight tracking-wider text-white/60 sm:text-xs">
              <p className="truncate font-medium text-white/80">
                {name || t('cardName')}
              </p>
              <p>
                {t('closesAndDue', { closingDay: padDay(closingDay), dueDay: padDay(dueDay) })}
              </p>
            </div>
          </div>

          <div>
            <p className="text-[10px] text-white/50 sm:text-xs">
              {amountLabel}
            </p>
            <p className="truncate text-xl font-semibold sm:text-2xl">
              {amount}
            </p>
            {typeof usage === 'number' && (
              <div className="mt-1.5 h-1 w-2/3 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(0, Math.min(1, usage)) * 100}%`,
                    backgroundColor: color,
                  }}
                />
              </div>
            )}
          </div>

          <div className="flex items-end justify-between gap-3">
            {secondary ? (
              <div className="min-w-0">
                <p className="text-[10px] text-white/50 sm:text-xs">
                  {secondaryLabel}
                </p>
                <p className="truncate text-sm font-medium sm:text-base">
                  {secondary}
                </p>
              </div>
            ) : (
              <span />
            )}
            <Mark color={color} />
          </div>
        </div>
      </div>
    </div>
  )
}

function Chip() {
  return (
    <svg
      viewBox="0 0 40 30"
      className="h-6 w-8 sm:h-7 sm:w-9"
      aria-hidden
      fill="none"
    >
      <rect
        x="0.5"
        y="0.5"
        width="39"
        height="29"
        rx="5"
        className="fill-zinc-500/60 stroke-white/20"
      />
      <path
        d="M0 10h12M0 20h12M28 10h12M28 20h12M12 0v30M28 0v30M12 15h16"
        className="stroke-black/40"
      />
    </svg>
  )
}

// marca genérica: duas faixas inclinadas na cor do cartão
function Mark({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 48 32" className="h-7 w-10 shrink-0" aria-hidden>
      <path d="M2 4h12l10 24H12z" fill={color} />
      <path d="M20 4h12l10 24H30z" fill={color} opacity={0.7} />
    </svg>
  )
}
