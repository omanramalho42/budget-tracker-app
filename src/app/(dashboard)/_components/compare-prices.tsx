'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { comparePrices } from '../_actions/compare-prices'

const money = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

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
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  const [result, setResult] = useState<{
    key: string
    data: Awaited<ReturnType<typeof comparePrices>>
  }>()
  if (!items.length) return null
  const id = (cnpj || '').replace(/[.\s/-]/g, '').toUpperCase()
  if (!/^[A-Z0-9]{12}\d{2}$/.test(id)) {
    return (
      <p className="text-xs text-muted-foreground">
        Informe o CNPJ para comparar preços de compras no mesmo estabelecimento.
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
          setError(false)
          try {
            setResult({ key, data: await comparePrices(input) })
          } catch {
            setError(true)
          } finally {
            setPending(false)
          }
        }}
      >
        {pending ? 'Comparando…' : 'Comparar preços com IA'}
      </Button>
      {error && (
        <p role="alert">
          Não foi possível consultar as compras. Tente novamente.
        </p>
      )}
      {data && (
        <div
          className="max-h-64 space-y-2 overflow-auto rounded-lg border p-3 text-xs"
          aria-live="polite"
        >
          <p>
            Preço por unidade · até 500 itens anteriores deste CNPJ e das outras
            empresas do seu catálogo
          </p>
          {data.aiFailed && (
            <p>
              IA indisponível em parte da comparação. Nela, só nomes iguais
              contam.
            </p>
          )}
          {!data.matches.some(Boolean) && !data.others.some(Boolean) && (
            <p>Nenhum produto equivalente encontrado.</p>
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
                    label="Neste estabelecimento"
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
  const percent = (price / purchase.unitPrice - 1) * 100
  const size = `${Math.abs(percent).toLocaleString('pt-BR', {
    maximumFractionDigits: 2,
  })}%`
  const change = otherStore
    ? percent === 0
      ? 'Mesmo preço'
      : `Aqui está ${size} mais ${percent > 0 ? 'caro' : 'barato'}`
    : percent === 0
      ? 'Sem alteração'
      : `${percent > 0 ? 'Alta' : 'Queda'} de ${size}`
  return (
    <>
      <p>
        {label}: {purchase.name} em{' '}
        {new Date(purchase.transaction.date).toLocaleDateString('pt-BR', {
          timeZone: 'UTC',
        })}
      </p>
      <p>
        {money.format(purchase.unitPrice)}
        {otherStore ? ' lá, ' : ' → '}
        {money.format(price)}
        {otherStore ? ' aqui' : ''} · {change}
      </p>
    </>
  )
}
