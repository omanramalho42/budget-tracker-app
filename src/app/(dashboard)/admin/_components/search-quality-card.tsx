'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { AdminOverview } from '@/lib/admin-metrics'
import { formatCnpj } from '@/lib/cnpj'

import { formatDateTime, integer, percent } from './format'

type Recent = AdminOverview['recent'][number]

const kinds: Record<string, string> = {
  company: 'Empresa',
  prices: 'Comparação do cupom',
  search: 'Busca de produto',
  basket: 'Lista de compras',
}

const outcomes: Record<string, string> = {
  found: 'Encontrou',
  not_found: 'Não encontrou',
  unavailable: 'Falhou',
}

function Result({ row }: { row: Recent }) {
  if (row.kind === 'company') {
    if (!row.suggestedCategory) return <>Sem categoria sugerida</>
    const choice =
      row.accepted === null
        ? 'sem gasto lançado ainda'
        : row.accepted
          ? 'aceita'
          : 'trocada por outra'
    return (
      <>
        Sugeriu {row.suggestedCategory} ({choice})
      </>
    )
  }
  return (
    <>
      <p>
        {row.matched} de {row.asked} produtos encontrados
      </p>
      {row.pairs.length > 0 && (
        <details>
          <summary className="cursor-pointer text-muted-foreground">
            Produtos relacionados
          </summary>
          <ul className="mt-1 space-y-1">
            {row.pairs.map((pair, index) => (
              <li key={index}>
                {pair.asked}: {pair.matched ?? 'sem equivalente'}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}

export function SearchQualityCard({ data }: { data: AdminOverview }) {
  const { companies, prices, recent } = data
  const metrics = [
    {
      label: 'Empresas encontradas pelo CNPJ',
      value: percent(companies.found, companies.total),
      detail: `Consultas: ${integer.format(companies.total)}. Falhas: ${integer.format(companies.unavailable)}`,
    },
    {
      label: 'Categorias sugeridas aceitas',
      value: percent(
        companies.accepted,
        companies.accepted + companies.rejected,
      ),
      detail: `Sugestões com gasto lançado: ${integer.format(companies.accepted + companies.rejected)}`,
    },
    {
      label: 'Produtos encontrados nas buscas de preço',
      value: percent(prices.matched, prices.asked),
      detail: `Buscas: ${integer.format(prices.total)}. Falhas: ${integer.format(prices.unavailable)}`,
    },
  ]
  return (
    <Card>
      <CardHeader>
        <CardTitle>Qualidade das consultas</CardTitle>
        <p className="text-sm text-muted-foreground">
          Se as buscas de empresas e preços trazem respostas úteis
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <dl className="grid gap-4 sm:grid-cols-3">
          {metrics.map((metric) => (
            <div key={metric.label}>
              <dt className="text-sm text-muted-foreground">{metric.label}</dt>
              <dd className="text-2xl font-semibold">{metric.value}</dd>
              <dd className="text-xs text-muted-foreground">{metric.detail}</dd>
            </div>
          ))}
        </dl>
        {recent.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Quando</TableHead>
                <TableHead>Consulta</TableHead>
                <TableHead>CNPJ</TableHead>
                <TableHead>Resultado</TableHead>
                <TableHead>Resposta</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recent.map((row) => (
                <TableRow key={row.id} className="align-top">
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {formatDateTime(row.createdAt)}
                  </TableCell>
                  <TableCell>
                    {kinds[row.kind] ?? row.kind}
                  </TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {row.cnpj ? formatCnpj(row.cnpj) : '—'}
                  </TableCell>
                  <TableCell>{outcomes[row.outcome] ?? row.outcome}</TableCell>
                  <TableCell>
                    <Result row={row} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
