'use client'

import { useTranslations } from 'next-intl'
import React from 'react'

import { Nfc } from 'lucide-react'

import { cardLook, contrast } from '@/lib/card-styles'
import { cn } from '@/lib/utils'
import { padDay } from '@/lib/credit-card'
import { BankAccountTypeLabel, type BankAccountType } from '@/schema/account'

import { AccountIcon } from './account-icon'

interface CreditCardVisualProps {
  name: string
  color: string
  // sem fatura nem chip quando não é cartão de crédito
  type?: BankAccountType
  // visual escolhido (src/lib/card-styles.ts); sem ele, o clássico
  cardStyle?: string | null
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

// Sem estilo, é um cartão escuro com acabamento de vidro e a cor do cartão como
// destaque. As letras seguem o visual, para contrastar sempre com o fundo.
export function CreditCardVisual({
  name,
  color,
  type = 'CREDIT_CARD',
  cardStyle,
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
  const tType = useTranslations('Validation')
  const isCard = type === 'CREDIT_CARD'
  const look = cardLook(cardStyle, color)
  const classic = look.kind === 'classic'
  const glow = look.kind === 'art' ? look.base : color
  const small = classic ? 'opacity-75' : 'font-medium'
  return (
    <div className={cn('relative w-full', stacked && 'pt-4', className)}>
      {stacked && (
        <>
          {/* brilho colorido atrás do cartão */}
          <div
            aria-hidden
            className="pointer-events-none absolute -left-6 top-6 h-24 w-20 rotate-12 rounded-2xl opacity-60 blur-2xl"
            style={{ backgroundColor: glow }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-6 bottom-2 h-24 w-20 -rotate-12 rounded-2xl opacity-50 blur-2xl"
            style={{ backgroundColor: glow }}
          />
          {/* segundo cartão aparecendo atrás */}
          <div
            aria-hidden
            className="absolute inset-x-6 top-0 h-10 rounded-t-2xl"
            style={{ backgroundColor: glow }}
          />
        </>
      )}

      <div
        className={cn(
          'relative aspect-[1.586] w-full overflow-hidden rounded-2xl border bg-cover bg-origin-border p-5 shadow-xl shadow-black/30',
          classic
            ? 'border-white/10 bg-gradient-to-br from-zinc-800 via-zinc-900 to-black'
            : 'border-foreground/15',
        )}
        style={{
          fontVariantNumeric: 'tabular-nums',
          color: look.ink,
          ...(!classic && { backgroundColor: look.base }),
          // conta: a cor toma o fundo, para não parecer um cartão
          ...(classic &&
            !isCard && {
              backgroundImage: `linear-gradient(135deg, color-mix(in srgb, ${color} 45%, #09090b), #09090b)`,
            }),
          ...(look.kind === 'art' && {
            backgroundImage: `url(${look.image})`,
            // contorno na cor do fundo: valor comprido que passa sobre o desenho
            textShadow: `0 0 2px ${look.base}, 0 0 4px ${look.base}, 0 0 8px ${look.base}`,
          }),
        }}
      >
        {/* reflexo e recorte decorativo */}
        {look.kind !== 'art' && (
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-10 -right-10 h-40 w-40 rounded-3xl border border-current opacity-15"
          />
        )}
        {classic && (
          <>
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full opacity-25 blur-3xl"
              style={{ backgroundColor: color }}
            />
          </>
        )}

        <div className="relative flex h-full flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              {isCard ? (
                <>
                  <Chip onLight={contrast(look.base, '#ffffff') < 4.5} />
                  <Nfc className={cn('h-5 w-5', small)} />
                </>
              ) : (
                <AccountIcon type={type} className="h-7 w-7" />
              )}
            </div>
            <div className="min-w-0 text-right text-[10px] uppercase leading-tight tracking-wider sm:text-xs">
              <p className="truncate font-semibold">{name || t('cardName')}</p>
              <p className={small}>
                {isCard
                  ? t('closesAndDue', {
                      closingDay: padDay(closingDay),
                      dueDay: padDay(dueDay),
                    })
                  : tType(BankAccountTypeLabel[type])}
              </p>
            </div>
          </div>

          <div>
            <p className={cn('text-[10px] sm:text-xs', small)}>{amountLabel}</p>
            <p className="truncate text-xl font-semibold sm:text-2xl">
              {amount}
            </p>
            {typeof usage === 'number' && (
              <div className="relative mt-1.5 h-1 w-1/2 overflow-hidden rounded-full">
                <div className="absolute inset-0 bg-current opacity-25" />
                <div
                  className="relative h-full rounded-full"
                  style={{
                    width: `${Math.max(0, Math.min(1, usage)) * 100}%`,
                    backgroundColor: look.accent,
                  }}
                />
              </div>
            )}
          </div>

          <div className="flex items-end justify-between gap-3">
            {secondary ? (
              <div className="min-w-0">
                <p className={cn('text-[10px] sm:text-xs', small)}>
                  {secondaryLabel}
                </p>
                <p className="truncate text-sm font-medium sm:text-base">
                  {secondary}
                </p>
              </div>
            ) : (
              <span />
            )}
            {isCard && look.kind !== 'art' && <Mark color={look.accent} />}
          </div>
        </div>
      </div>
    </div>
  )
}

function Chip({ onLight }: { onLight: boolean }) {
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
        className={
          onLight
            ? 'fill-zinc-200 stroke-black/50'
            : 'fill-zinc-400 stroke-white/40'
        }
      />
      <path
        d="M0 10h12M0 20h12M28 10h12M28 20h12M12 0v30M28 0v30M12 15h16"
        className="stroke-black/50"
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
