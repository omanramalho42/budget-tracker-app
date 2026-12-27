'use client'

import { planErrorReason } from '@/lib/plan-error'
import { useTranslations } from 'next-intl'
import { useEffect } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Plus, Search } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { SearchSharedPrices } from '../../_actions/shared-prices'

import { achievementsKey } from '@/components/achievements/use-achievements'
import { usePlanGate, usePlansDialog } from '@/components/plans/plans-dialog'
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
import { featureCredits } from '@/lib/plan-catalog'
import { type ItemKind } from '@/lib/item-kinds'
import type { Point, PriceSearch } from '@/services/microservice/prices'

import { measurePrice, money, place, priceOf, useFormats } from './format'
import PriceHistory from './price-history'

const formSchema = z.object({
  query: z
    .string()
    .trim()
    .min(2, 'atLeast2' as const)
    .max(120, 'shorterName' as const),
})

/** kind null: o tipo mais comum entre os achados. */
export type SearchFilter = { query: string; kind: ItemKind | null }

type Result = PriceSearch['results'][number]

function PriceChange({ result }: { result: Result }) {
  const t = useTranslations('SearchCard')
  const { day } = useFormats()
  const { previous } = result
  if (!previous) return null
  const change = result.priceCents - previous.priceCents
  const source = previous.mine
    ? t('onYourPurchase')
    : t('onSomeoneElsesPurchase')
  if (!change)
    return (
      <p className="text-xs text-muted-foreground">
        {t('samePriceAs', { observedOn: day(previous.observedOn), source })}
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
      {change > 0 ? t('up') : t('down')} {t('percentWas', { percent })}{' '}
      {t('priceOn', {
        priceCents: priceOf(previous.priceCents, previous),
        observedOn: day(previous.observedOn),
        source,
      })}
    </p>
  )
}

/** Uma loja com o preço do que foi buscado. */
function ResultRow({
  result,
  index,
  heading,
}: {
  result: Result
  index: number
  /** Nome já escrito no título da opção: não se repete em cada loja. */
  heading?: string
}) {
  const t = useTranslations('SearchCard')
  const { day, distance } = useFormats()
  const perMeasure = measurePrice(result)
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: Math.min(index, 8) * 0.03 }}
      className="flex items-start justify-between gap-3 border-t pt-3"
    >
      <div className="min-w-0 space-y-0.5">
        {result.product !== heading && (
          <p className="font-medium">
            {result.product}
            {result.detail && ` (${result.detail})`}
          </p>
        )}
        <p className="text-muted-foreground">
          {result.store.name}
          {result.store.distanceKm !== null &&
            t('away', { distance: distance(result.store.distanceKm) })}
        </p>
        <p className="text-xs text-muted-foreground">
          {[
            place(result.store.district, result.store.city),
            t('seenOn', { observedOn: day(result.observedOn) }),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <PriceChange result={result} />
      </div>
      <div className="shrink-0 text-right">
        <p className="text-base font-semibold">
          {priceOf(result.priceCents, result)}
        </p>
        {perMeasure && (
          <p className="text-xs text-muted-foreground">{perMeasure}</p>
        )}
        {result.mine && <Badge variant="secondary">{t('yourPurchase')}</Badge>}
      </div>
    </motion.div>
  )
}

/** Um produto em um tamanho, com as lojas que o vendem. */
function OptionGroup({
  option,
  results,
  onAdd,
}: {
  option: PriceSearch['options'][number]
  results: Result[]
  onAdd: (name: string) => void
}) {
  const t = useTranslations('SearchCard')
  const perMeasure = measurePrice(option)
  const size = option.soldBy
    ? t(option.soldBy === 'kg' ? 'soldByKg' : 'soldByLiter')
    : (option.size ?? t('sizeNotGiven'))
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <h3 className="text-base font-medium">{option.product}</h3>
          <Badge variant={option.size ? 'secondary' : 'outline'}>{size}</Badge>
          <p>
            {t('startingAt')}{' '}
            <strong>{priceOf(option.lowCents, option)}</strong>
            {perMeasure && ` (${perMeasure})`} {t('at')}{' '}
            {t('stores', { count: option.stores })}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          aria-label={t('addToList', { query: option.product })}
          onClick={() => onAdd(option.product.slice(0, 120))}
        >
          <Plus className="mr-1 h-4 w-4" />
          {t('addOption')}
        </Button>
      </div>
      {results.map((result, index) => (
        <ResultRow
          key={`${result.cnpj}-${result.product}`}
          result={result}
          index={index}
          heading={option.product}
        />
      ))}
    </section>
  )
}

/** Faixa de preço de serviços e compras avulsas. */
function PriceRange({ data }: { data: PriceSearch }) {
  const t = useTranslations('SearchCard')
  const { range, kind } = data
  if (!range) return null
  const { lowCents, medianCents, highCents } = range
  const stores = t('places', { count: range.stores })
  return (
    <div className="space-y-1 rounded-lg border p-4">
      <p className="text-base">
        {lowCents === highCents ? (
          <strong>{money(lowCents)}</strong>
        ) : (
          <>
            {t('from')} <strong>{money(lowCents)}</strong> {t('to')}{' '}
            <strong>{money(highCents)}</strong>
          </>
        )}{' '}
        {t('atStores', { stores })}
      </p>
      {data.results.length > 2 && (
        <p className="text-muted-foreground">
          {t('middlePrice', { medianCents: money(medianCents) })}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        {data.results.length === 1
          ? t('theresOnlyOnePriceSoFar')
          : range.sameProduct
            ? kind === 'service'
              ? t('itsTheSameServiceWithThe')
              : t('itsTheSameProductInAll')
            : kind === 'service'
              ? t('thePriceDependsOnWhatsIncluded')
              : t('theseAreSimilarItemsNotThe')}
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
  const t = useTranslations('SearchCard')
  const tPlan = useTranslations('PlanErrors')
  const tKind = useTranslations('ItemKinds')
  const allowed = usePlanGate()
  const client = useQueryClient()
  const showPlans = usePlansDialog()
  const { distance } = useFormats()
  const { query, kind } = filter
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { query },
  })
  // o mapa também limpa a busca
  const { reset } = form
  useEffect(() => {
    reset({ query })
  }, [query, reset])
  const search = useQuery({
    queryKey: ['shared-prices', 'search', query, origin, radiusKm, kind],
    queryFn: async () => {
      const found = await SearchSharedPrices({ query, origin, radiusKm, kind })
      client.invalidateQueries({ queryKey: achievementsKey })
      return found
    },
    enabled: Boolean(query),
    // cada busca gasta créditos: nada de repetir sozinha
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: Infinity,
    gcTime: Infinity,
  })
  const searchProblem = planErrorReason(search.error)
  const {
    results = [],
    history = [],
    cities = [],
    kinds = [],
    options = [],
    relatedStores = [],
  } = search.data ?? {}
  const recurring = search.data?.kind === 'recurring'
  const size = search.data?.referenceSize
  // 1 L e 2 L não são a mesma compra: cada opção tem o seu menor preço
  const separate = options.length > 1
  const stores = new Set(results.map((result) => result.cnpj)).size

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">
          {t('searchForAProductOrService')}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <Form {...form}>
          <form
            className="flex items-start gap-2"
            onSubmit={form.handleSubmit(async (values) => {
              if (!(await allowed(featureCredits.savings))) return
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
                  <FormLabel className="sr-only">
                    {t('productOrService')}
                  </FormLabel>
                  <FormControl>
                    <Input placeholder={t('eGRice5kgOilChange')} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit">
              <Search className="mr-2 h-4 w-4" />
              {t('search')}
            </Button>
          </form>
        </Form>

        {search.isLoading && <p>{t('searching')}</p>}
        {search.isError && (
          <p role="alert">
            {searchProblem ? (
              <>
                {tPlan(searchProblem)}{' '}
                <button
                  type="button"
                  onClick={() => showPlans(searchProblem)}
                  className="font-semibold underline"
                >
                  {tPlan('seeOptions')}
                </button>
              </>
            ) : (
              t('couldntSearchRightNowTryAgain')
            )}
          </p>
        )}
        {kinds.length > 1 && (
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={t('type')}
          >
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
                {tKind(item.kind)}
              </Button>
            ))}
          </div>
        )}
        {search.data && !results.length && (
          <p className="text-muted-foreground">
            {t('noSharedPrice', { query })}
            {origin ? t('withinKm', { radiusKm }) : ''}{' '}
            {t('yetTryAShorterName')}
            {origin ? t('orALongerDistance') : ''}.
          </p>
        )}
        {search.data && <PriceRange data={search.data} />}
        {separate && (
          <p>{t('differentOptions', { count: options.length, query })}</p>
        )}
        {results.length > 0 && recurring && !separate && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              {t('startingAt')}{' '}
              <strong>{priceOf(results[0].priceCents, results[0])}</strong>{' '}
              {t('at')} {t('stores', { count: stores })}
            </p>
            <Button variant="outline" size="sm" onClick={() => onAdd(query)}>
              <Plus className="mr-1 h-4 w-4" />
              {t('addToList', { query })}
            </Button>
          </div>
        )}
        {history.length > 1 && <PriceHistory data={history} size={size} />}
        {separate
          ? options.map((option) => (
              <OptionGroup
                key={option.id}
                option={option}
                results={results.filter(({ option: id }) => id === option.id)}
                onAdd={onAdd}
              />
            ))
          : results.map((result, index) => (
              <ResultRow
                key={`${result.cnpj}-${result.product}-${result.size}`}
                result={result}
                index={index}
              />
            ))}
        {relatedStores.length > 0 && (
          <div className="space-y-2 border-t pt-3">
            <p className="font-medium">{t('otherPlacesInTheSameLine')}</p>
            <p className="text-xs text-muted-foreground">
              {t('noSharedPriceForThisSearch')}
            </p>
            {relatedStores.map((store) => (
              <div key={store.cnpj}>
                <p>
                  {store.name}
                  {store.distanceKm !== null &&
                    t('away', { distance: distance(store.distanceKm) })}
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
              {t('referencePriceByCity')}
              {size ? ` (${size})` : ''}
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
