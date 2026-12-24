'use client'

import { usePlanGate } from '@/components/plans/plan-dialog'
import { featureCredits } from '@/lib/plan-catalog'
import { planErrorReason } from '@/lib/plan-error'
import { usePlanErrorToast } from '@/lib/use-plan-error'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useMoney } from '@/hooks/use-money'
import { comparePrices } from '../_actions/compare-prices'

export default function ComparePrices({
  cnpj,
  items,
  date,
  transactionId,
}: {
  cnpj?: string | null
  items: { name: string; unitPrice: number }[]
  date: Date
  transactionId?: string
}) {
  const t = useTranslations('ComparePrices')
  const planGate = usePlanGate()
  const showError = usePlanErrorToast()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{
    key: string
    data: Awaited<ReturnType<typeof comparePrices>>
  }>()
  if (!items.length) return null
  const id = (cnpj || '').replace(/[.\s/-]/g, '').toUpperCase()
  if (!/^[A-Z0-9]{12}\d{2}$/.test(id)) {
    return (
      <p className="text-xs text-muted-foreground">
        {t('enterTheCnpjToComparePrices')}
      </p>
    )
  }
  const input = {
    cnpj: id,
    date: new Date(date),
    names: items.map((item) => item.name),
    transactionId,
  }
  const key = JSON.stringify(input)
  const data = result?.key === key ? result.data : null
  return (
    <div className="space-y-2 text-sm">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending || items.some((item) => !item.name.trim())}
        onClick={async () => {
          setPending(true)
          setError(null)
          try {
            if (!(await planGate(featureCredits.savings))) return
            setResult({ key, data: await comparePrices(input) })
          } catch (cause) {
            const message = t('couldntLoadYourPurchasesTryAgain')
            if (planErrorReason(cause)) showError(cause, message)
            else setError(message)
          } finally {
            setPending(false)
          }
        }}
      >
        {pending ? t('comparing') : t('comparePricesWithAi')}
      </Button>
      {error && (
        <p role="alert">
          {error}
        </p>
      )}
      {data && (
        <div
          className="max-h-64 space-y-2 overflow-auto rounded-lg border p-3 text-xs"
          aria-live="polite"
        >
          <p>
            {t('pricePerUnitScope')}
          </p>
          {data.aiFailed && (
            <p>
              {t('aiWasUnavailableForPartOf')}
            </p>
          )}
          {!data.matches.some(Boolean) && !data.others.some(Boolean) && (
            <p>{t('noEquivalentProductFound')}</p>
          )}
          {items.map((item, index) => {
            const previous = data.matches[index]
            const other = data.others[index]
            if (!previous && !other) return null
            return (
              <div className="border-t pt-2" key={index}>
                <strong>{item.name}</strong>
                {previous && (
                  <PriceChange
                    label={t('atThisStore')}
                    purchase={previous}
                    price={Number(item.unitPrice)}
                  />
                )}
                {other && (
                  <PriceChange
                    label={other.store}
                    purchase={other}
                    price={Number(item.unitPrice)}
                    otherStore
                  />
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function PriceChange({
  label,
  purchase,
  price,
  otherStore = false,
}: {
  label: string
  purchase: {
    name: string
    unitPrice: number
    transaction: { date: Date }
  }
  price: number
  otherStore?: boolean
}) {
  const t = useTranslations('ComparePrices')
  const locale = useLocale()
  const money = useMoney()
  const percent = (price / purchase.unitPrice - 1) * 100
  const size = `${Math.abs(percent).toLocaleString(locale, {
    maximumFractionDigits: 2,
  })}%`
  const change = otherStore
    ? percent === 0
      ? t('samePrice')
      : t(percent > 0 ? 'moreExpensive' : 'cheaper', { size })
    : percent === 0
      ? t('noChange')
      : t(percent > 0 ? 'wentUp' : 'wentDown', { size })
  const before = money.format(purchase.unitPrice)
  const now = money.format(price)
  return (
    <>
      <p>
        {t('purchaseOn', {
          label,
          name: purchase.name,
          date: new Date(purchase.transaction.date).toLocaleDateString(locale, {
            timeZone: 'UTC',
          }),
        })}
      </p>
      <p>
        {otherStore
          ? t('thereAndHere', { before, now, change })
          : `${before} → ${now} · ${change}`}
      </p>
    </>
  )
}
