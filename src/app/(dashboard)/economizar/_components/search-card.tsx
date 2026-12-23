'use client'

import { useEffect } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Plus, Search } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { SearchSharedPrices } from '../../_actions/shared-prices'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { itemKindLabels, type ItemKind } from '@/lib/item-kinds'
import type { Point, PriceSearch } from '@/services/microservice/prices'

import { day, distance, money, place } from './format'
import PriceHistory from './price-history'

const formSchema = z.object({
  query: z
    .string()
    .trim()
    .min(2, 'Escreva pelo menos 2 letras')
    .max(120, 'Use um nome mais curto'),
})

/** kind null: o tipo mais comum entre os achados. */
export type SearchFilter = { query: string; kind: ItemKind | null }

type Result = PriceSearch['results'][number]

function PriceChange({ result }: { result: Result }) {
  const { previous } = result
  if (!previous) return null
  const change = result.priceCents - previous.priceCents
  const source = previous.mine ? 'na sua compra' : 'na compra de outra pessoa'
  if (!change)
    return (
      <p className="text-xs text-muted-foreground">
        Mesmo preço de {day(previous.observedOn)}, {source}
      </p>
    )
  const percent = Math.round((Math.abs(change) / previous.priceCents) * 100)
  return (
    <p
      className={
        change > 0
          ? 'text-xs text-red-600 dark:text-red-400'
          : 'text-xs text-emerald-600 dark:text-emerald-400'
      }
    >
      {change > 0 ? 'Subiu' : 'Caiu'} {percent}%: era{' '}
      {money(previous.priceCents)} em {day(previous.observedOn)}, {source}
    </p>
  )
}

/** Faixa de preço de serviços e compras avulsas. */
function PriceRange({ data }: { data: PriceSearch }) {
  const { range, kind } = data
  if (!range) return null
  const { lowCents, medianCents, highCents } = range
  const stores = `${range.stores} ${range.stores === 1 ? 'lugar' : 'lugares'}`
  return (
    <div className="space-y-1 rounded-lg border p-4">
      <p className="text-base">
        {lowCents === highCents ? (
          <strong>{money(lowCents)}</strong>
        ) : (
          <>
            De <strong>{money(lowCents)}</strong> a{' '}
            <strong>{money(highCents)}</strong>
          </>
        )}{' '}
        em {stores}
      </p>
      {data.results.length > 2 && (
        <p className="text-muted-foreground">
          O preço do meio é {money(medianCents)}.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        {data.results.length === 1
          ? 'Só há um preço até agora, ainda sem outro para comparar.'
          : range.sameProduct
            ? kind === 'service'
              ? 'É o mesmo serviço, com a mesma descrição.'
              : 'É o mesmo produto em todos.'
            : kind === 'service'
              ? 'O preço muda com o que está incluído e com o modelo atendido. Confira a descrição de cada um.'
              : 'São itens parecidos, e não o mesmo modelo. A diferença não é uma economia garantida.'}
      </p>
    </div>
  )
}

export default function SearchCard({
  origin,
  radiusKm,
  filter,
  onFilter,
  onAdd,
}: {
  origin: Point | null
  radiusKm: number
  filter: SearchFilter
  onFilter: (filter: SearchFilter) => void
  onAdd: (name: string) => void
}) {
  const { query, kind } = filter
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { query },
  })
  // o mapa também limpa a busca
  const { reset } = form
  useEffect(() => {
    if (!query) reset({ query: '' })
  }, [query, reset])
  const search = useQuery({
    queryKey: ['shared-prices', 'search', query, origin, radiusKm, kind],
    queryFn: () => SearchSharedPrices({ query, origin, radiusKm, kind }),
    enabled: Boolean(query),
    retry: 1,
  })
  const {
    results = [],
    history = [],
    cities = [],
    kinds = [],
    relatedStores = [],
  } = search.data ?? {}
  const recurring = search.data?.kind === 'recurring'
  const size = search.data?.referenceSize
  const stores = new Set(results.map((result) => result.cnpj)).size

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Buscar um produto ou serviço</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <Form {...form}>
          <form
            className="flex items-start gap-2"
            onSubmit={form.handleSubmit((values) => {
              // a mesma busca não muda a chave: refaz o pedido
              if (values.query === query) {
                search.refetch()
                return
              }
              onFilter({ query: values.query, kind: null })
            })}
          >
            <FormField
              control={form.control}
              name="query"
              render={({ field }) => (
                <FormItem className="flex-1 space-y-0">
                  <FormLabel className="sr-only">Produto ou serviço</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Ex.: arroz 5kg, troca de óleo, abajur"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit">
              <Search className="mr-2 h-4 w-4" />
              Buscar
            </Button>
          </form>
        </Form>

        {search.isLoading && <p>Buscando…</p>}
        {search.isError && (
          <p role="alert">Não foi possível buscar agora. Tente de novo.</p>
        )}
        {kinds.length > 1 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo">
            {kinds.map((item) => (
              <Button
                key={item.kind}
                size="sm"
                variant={
                  item.kind === search.data?.kind ? 'secondary' : 'outline'
                }
                aria-pressed={item.kind === search.data?.kind}
                onClick={() => onFilter({ query, kind: item.kind })}
              >
                {itemKindLabels[item.kind]}
              </Button>
            ))}
          </div>
        )}
        {search.data && !results.length && (
          <p className="text-muted-foreground">
            Ninguém compartilhou o preço de “{query}”
            {origin ? ` em até ${radiusKm} km` : ''} ainda. Tente um nome mais
            curto{origin ? ' ou uma distância maior' : ''}.
          </p>
        )}
        {search.data && <PriceRange data={search.data} />}
        {results.length > 0 && recurring && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              A partir de <strong>{money(results[0].priceCents)}</strong> em{' '}
              {stores} {stores === 1 ? 'loja' : 'lojas'}
            </p>
            <Button variant="outline" size="sm" onClick={() => onAdd(query)}>
              <Plus className="mr-1 h-4 w-4" />
              Pôr “{query}” na lista
            </Button>
          </div>
        )}
        {history.length > 1 && <PriceHistory data={history} size={size} />}
        {results.map((result, index) => (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: Math.min(index, 8) * 0.03 }}
            key={`${result.cnpj}-${result.product}-${result.size}`}
            className="flex items-start justify-between gap-3 border-t pt-3"
          >
            <div className="min-w-0 space-y-0.5">
              <p className="font-medium">
                {result.product}
                {result.detail && ` (${result.detail})`}
              </p>
              <p className="text-muted-foreground">
                {result.store.name}
                {result.store.distanceKm !== null &&
                  `, a ${distance(result.store.distanceKm)}`}
              </p>
              <p className="text-xs text-muted-foreground">
                {[
                  place(result.store.district, result.store.city),
                  `visto em ${day(result.observedOn)}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <PriceChange result={result} />
            </div>
            <div className="shrink-0 text-right">
              <p className="text-base font-semibold">
                {money(result.priceCents)}
              </p>
              {result.mine && <Badge variant="secondary">Sua compra</Badge>}
            </div>
          </motion.div>
        ))}
        {relatedStores.length > 0 && (
          <div className="space-y-2 border-t pt-3">
            <p className="font-medium">
              Outros lugares do mesmo ramo por perto
            </p>
            <p className="text-xs text-muted-foreground">
              Ainda sem preço compartilhado para essa busca. Vale perguntar o
              preço.
            </p>
            {relatedStores.map((store) => (
              <div key={store.cnpj}>
                <p>
                  {store.name}
                  {store.distanceKm !== null &&
                    `, a ${distance(store.distanceKm)}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {[place(store.district, store.city), store.activity]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            ))}
          </div>
        )}
        {cities.length > 1 && (
          <div className="border-t pt-3">
            <p className="font-medium">
              Preço de referência por cidade{size ? ` (${size})` : ''}
            </p>
            {cities.slice(0, 8).map((item) => (
              <p key={item.city} className="flex justify-between gap-3">
                <span className="text-muted-foreground">{item.city}</span>
                {money(item.medianCents)}
              </p>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
