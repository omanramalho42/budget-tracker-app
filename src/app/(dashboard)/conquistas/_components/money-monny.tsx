'use client'

import { useLocale, useTranslations } from 'next-intl'

import styles from '@/components/achievements/achievements.module.css'
import { fireArt } from '@/components/achievements/fire-monny'
import { useMoney } from '@/hooks/use-money'
import { MONEY_LEVELS, moneyLevel } from '@/lib/achievements'
import { monnyArt } from '@/lib/monny-art'
import { cn } from '@/lib/utils'

/** O Monny do mês, do sem um tostão ao milionário, conforme o que sobrou. */
export function MoneyMonny({
  income,
  expense,
}: {
  income: number
  expense: number
}) {
  const t = useTranslations('Achievements')
  const locale = useLocale()
  const money = useMoney()
  const status = moneyLevel(income, expense)
  // para baixo, para não mostrar a meta do próximo nível antes da hora
  const percent = (share: number) =>
    new Intl.NumberFormat(locale, {
      style: 'percent',
      maximumFractionDigits: 0,
    }).format(Math.abs(Math.floor(share * 100 + 1e-9)) / 100)
  const next = MONEY_LEVELS.find((level) => status && level > status.level)

  return (
    <div
      aria-live="polite"
      className="flex min-h-44 items-center gap-3 overflow-hidden rounded-2xl bg-[#2a1d4f] bg-[radial-gradient(circle_at_22%_50%,#4a3183,#1b1538_75%)] p-3 text-white sm:gap-5 sm:px-5"
    >
      {/* a troca de imagem refaz a animação quando o nível muda */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={status?.level ?? 0}
        src={status ? monnyArt().money(status.level) : fireArt(0)}
        alt=""
        width={560}
        height={576}
        className={cn(
          'h-auto w-32 shrink-0 min-[400px]:w-36 sm:w-44',
          styles.levelUp,
        )}
      />
      {!status ? (
        <p>{t('moneyEmpty')}</p>
      ) : (
        <div className="min-w-0 flex-1">
          <p className="text-xl font-extrabold leading-tight sm:text-2xl">
            {t(`money_${status.level}`)}
          </p>
          <p className="sr-only">
            {t('moneyLevel', {
              level: status.level,
              total: MONEY_LEVELS.length,
            })}
          </p>
          <div aria-hidden className="mt-2 flex max-w-52 gap-1">
            {MONEY_LEVELS.map((level) => (
              <i
                key={level}
                className={cn(
                  'h-1.5 flex-1 rounded-full',
                  level <= status.level ? 'bg-amber-400' : 'bg-white/20',
                )}
              />
            ))}
          </div>
          <p className="mt-2 text-sm">
            {status.share === null
              ? t('moneyOnlyOut')
              : t(status.share < 0 ? 'moneyOver' : 'moneyLeft', {
                  percent: percent(status.share),
                })}
          </p>
          {status.missing !== null && next && (
            <p className="mt-1 text-sm text-white/75">
              {t('moneyNext', {
                amount: money.format(status.missing),
                name: t(`money_${next}`),
              })}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
