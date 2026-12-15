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
          <p>Preço por unidade · até 500 itens anteriores deste CNPJ</p>
          {data.aiFailed && (
            <p>IA indisponível. Comparação limitada a nomes iguais.</p>
          )}
          {!data.matches.some(Boolean) && (
            <p>Nenhum produto equivalente encontrado.</p>
          )}
          {data.matches.map((previous, index) => {
            if (!previous) return null
            const item = items[index]
            const percent =
              (Number(item.unitPrice) / previous.unitPrice - 1) * 100
            return (
              <div className="border-t pt-2" key={index}>
                <strong>{item.name}</strong>
                <p>
                  {previous.name} em{' '}
                  {new Date(previous.transaction.date).toLocaleDateString(
                    'pt-BR',
                  )}
                </p>
                <p>
                  {money.format(previous.unitPrice)} →{' '}
                  {money.format(item.unitPrice)} ·{' '}
                  {percent === 0
                    ? 'Sem alteração'
                    : (percent > 0 ? 'Alta de ' : 'Queda de ') +
                      Math.abs(percent).toLocaleString('pt-BR', {
                        maximumFractionDigits: 2,
                      }) +
                      '%'}
                </p>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
