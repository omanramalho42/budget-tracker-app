'use client'

import { usePlanGate } from '@/components/plans/plans-dialog'
import { featureCredits } from '@/lib/plan-catalog'
import { usePlanErrorToast } from '@/lib/use-plan-error'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { Fuel, TrashIcon } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { PlanPurchase } from '../../_actions/shared-prices'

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type {
  BasketResult,
  Point,
  PurchasePlan,
} from '@/services/microservice/prices'

import { money, place, useFormats } from './format'

export type BasketItem = { name: string; quantity: number }

const decimal = (value: string) => Number(value.replace(',', '.'))
const between = (min: number, max: number) => (value: string) =>
  decimal(value) >= min && decimal(value) <= max

const addSchema = z.object({
  name: z.string().trim().min(2, 'atLeast2' as const).max(120),
})
const tripSchema = z.object({
  fuel: z.enum(['gasolina', 'etanol', 'diesel']),
  kmPerLiter: z.string().refine(between(2, 60), 'kmRange' as const),
  fuelPrice: z
    .string()
    .trim()
    .refine((value) => !value || between(1, 20)(value), 'checkPrice' as const),
})

function Plan({
  title,
  plan,
  result,
  highlight,
}: {
  title: string
  plan: PurchasePlan
  result: BasketResult
  highlight?: boolean
}) {
  const t = useTranslations('BasketCard')
  const { day, decimal: quantity, distance } = useFormats()
  return (
    <div
      className={`space-y-3 rounded-lg border p-4 ${highlight ? 'border-emerald-500' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-medium">{title}</p>
        <p className="shrink-0 text-base font-semibold">
          {money(plan.totalCents)}
        </p>
      </div>
      {plan.stops.map((stop) => {
        const store = result.stores[stop.cnpj]
        return (
          <div key={stop.cnpj}>
            <p>
              {store.name}
              {store.distanceKm !== null && t('away', { distance: distance(store.distanceKm) })}
            </p>
            {place(store.district, store.city) && (
              <p className="text-xs text-muted-foreground">
                {place(store.district, store.city)}
              </p>
            )}
            <ul className="mt-1 text-xs text-muted-foreground">
              {stop.items.map(({ index, offer }) => (
                <li key={index} className="flex justify-between gap-3">
                  <span>
                    {quantity(result.items[index].quantity)} ×{' '}
                    {offer.product} ({day(offer.observedOn)})
                  </span>
                  <span>
                    {money(
                      Math.round(
                        offer.priceCents * result.items[index].quantity,
                      ),
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
      <p className="text-xs text-muted-foreground">
        {plan.tripCents !== null && plan.km !== null
          ? t('includesFuel', { tripCents: money(plan.tripCents), km: distance(plan.km) })
          : t('withoutTheTripCostWhichCouldnt')}
      </p>
      {plan.missing.length > 0 && (
        <p className="text-xs">
          {t('noPriceFor')}{' '}
          {plan.missing.map((index) => result.items[index].name).join(', ')}
        </p>
      )}
    </div>
  )
}

const samePlan = (a: PurchasePlan, b: PurchasePlan) =>
  a.stops.map((stop) => stop.cnpj).join() ===
  b.stops.map((stop) => stop.cnpj).join()

// só dá para falar em economia entre compras com os mesmos itens e custos
const comparable = (a: PurchasePlan, b: PurchasePlan) =>
  a.missing.join() === b.missing.join() &&
  (a.tripCents === null) === (b.tripCents === null)

function PlanResult({ result }: { result: BasketResult }) {
  const t = useTranslations('BasketCard')
  const { day, distance } = useFormats()
  const { single, split, usual, fuel } = result
  const best = split ?? single[0]
  const reference = usual && !samePlan(usual, best) ? usual : null
  const savings =
    best && reference && comparable(best, reference)
      ? reference.totalCents - best.totalCents
      : 0
  if (!best)
    return (
      <p className="text-muted-foreground">
        {t('thereAreNoRecentPricesFor')}
      </p>
    )
  return (
    <div className="flex flex-col gap-3" aria-live="polite">
      {savings > 0 && reference ? (
        <p className="text-base">
          {t('youSave')} <strong>{money(savings)}</strong> {t('comparedWith')}{' '}
          {t('usualStore', { name: result.stores[reference.stops[0].cnpj].name })}
        </p>
      ) : (
        usual &&
        samePlan(usual, best) && (
          <p className="text-base">
            {t('theStoreWhereYouUsuallyShop')}
          </p>
        )
      )}
      {split && (
        <Plan
          title={t('splittingBetweenTwoStores')}
          plan={split}
          result={result}
          highlight
        />
      )}
      {single.map((plan, index) => (
        <Plan
          key={plan.stops[0].cnpj}
          title={index === 0 ? t('bestSingleStore') : t('anotherOption')}
          plan={plan}
          result={result}
          highlight={!split && index === 0}
        />
      ))}
      {fuel && (
        <div className="flex items-start gap-3 rounded-lg border p-4">
          <Fuel className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-medium">
              {t('refuelAt', { name: fuel.station.store.name })}
              {fuel.station.store.distanceKm !== null &&
                t('away', {
                  distance: distance(fuel.station.store.distanceKm),
                })}
            </p>
            <p className="text-xs text-muted-foreground">
              {t('fuelPriceOn', { product: fuel.station.product, priceCents: money(fuel.station.priceCents), observedOn: day(fuel.station.observedOn) })}{' '}
              {money(fuel.medianCents)}.
            </p>
          </div>
        </div>
      )}
      {result.items.some((item) => item.comparedSize) && (
        <p className="text-xs text-muted-foreground">
          {t('comparedSizes')}{' '}
          {result.items
            .filter((item) => item.comparedSize)
            .map((item) => `${item.name} (${item.comparedSize})`)
            .join(', ')}
        </p>
      )}
    </div>
  )
}

export default function BasketCard({
  items,
  onChange,
  origin,
  radiusKm,
}: {
  items: BasketItem[]
  onChange: (items: BasketItem[]) => void
  origin: Point | null
  radiusKm: number
}) {
  const t = useTranslations('BasketCard')
  const showError = usePlanErrorToast()
  const allowed = usePlanGate()
  const addForm = useForm<z.infer<typeof addSchema>>({
    resolver: zodResolver(addSchema),
    defaultValues: { name: '' },
  })
  const tripForm = useForm<z.infer<typeof tripSchema>>({
    resolver: zodResolver(tripSchema),
    defaultValues: { fuel: 'gasolina', kmPerLiter: '10', fuelPrice: '' },
  })

  const plan = useMutation({
    // o React Query passa um segundo argumento, que não cabe em uma server action
    mutationFn: (input: Parameters<typeof PlanPurchase>[0]) =>
      PlanPurchase(input),
    onError: (error) => showError(error, t('couldntCompareThePurchaseRightNow')),
  })
  // mudou a lista, o lugar ou o trajeto: o resultado antigo não vale mais,
  // nem o que ainda estiver a caminho
  const trip = JSON.stringify(tripForm.watch())
  const { reset } = plan
  const revision = useRef(0)
  useEffect(() => {
    revision.current++
    reset()
  }, [items, origin, radiusKm, trip, reset])

  const add = addForm.handleSubmit(({ name }) => {
    if (items.length >= 30) {
      toast.error(t('theListTakesUpTo30'))
      return
    }
    if (!items.some((item) => item.name === name))
      onChange([...items, { name, quantity: 1 }])
    addForm.reset()
  })
  const compare = tripForm.handleSubmit(async ({ fuel, kmPerLiter, fuelPrice }) => {
    if (items.some((item) => !(item.quantity > 0 && item.quantity <= 1000))) {
      toast.error(t('checkTheQuantitiesInTheList'))
      return
    }
    const submitted = revision.current
    if (!(await allowed(featureCredits.savings))) return
    if (submitted !== revision.current) return
    plan.mutate({
      items,
      origin,
      radiusKm,
      kmPerLiter: decimal(kmPerLiter),
      fuel,
      fuelPriceCents: fuelPrice ? Math.round(decimal(fuelPrice) * 100) : null,
    })
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{t('myShoppingList')}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <Form {...addForm}>
          <form className="flex items-start gap-2" onSubmit={add}>
            <FormField
              control={addForm.control}
              name="name"
              render={({ field }) => (
                <FormItem className="flex-1 space-y-0">
                  <FormLabel className="sr-only">{t('listProduct')}</FormLabel>
                  <FormControl>
                    <Input placeholder={t('eGWholeMilk1l')} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" variant="outline">
              {t('add')}
            </Button>
          </form>
        </Form>
        <AnimatePresence initial={false}>
          {items.map((item, index) => (
            <motion.div
              key={item.name}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex items-center gap-2"
            >
              <p className="min-w-0 flex-1 break-words">{item.name}</p>
              <Input
                type="number"
                min="0.1"
                max="1000"
                step="any"
                className="w-20"
                aria-label={t('quantityOf', { name: item.name })}
                value={item.quantity || ''}
                onChange={(event) =>
                  onChange(
                    items.map((other, position) =>
                      position === index
                        ? { ...other, quantity: Number(event.target.value) }
                        : other,
                    ),
                  )
                }
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('removeItem', { name: item.name })}
                onClick={() =>
                  onChange(items.filter((_, position) => position !== index))
                }
              >
                <TrashIcon className="h-4 w-4" />
              </Button>
            </motion.div>
          ))}
        </AnimatePresence>
        {items.length > 0 && (
          <Form {...tripForm}>
            <form className="flex flex-col gap-4" onSubmit={compare}>
              <div className="grid gap-3 sm:grid-cols-3">
                <FormField
                  control={tripForm.control}
                  name="fuel"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('fuel')}</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="gasolina">{t('gasoline')}</SelectItem>
                          <SelectItem value="etanol">{t('ethanol')}</SelectItem>
                          <SelectItem value="diesel">{t('diesel')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
                <FormField
                  control={tripForm.control}
                  name="kmPerLiter"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('mileageKmPerLiter')}</FormLabel>
                      <FormControl>
                        <Input inputMode="decimal" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={tripForm.control}
                  name="fuelPrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('pricePerLiterOptional')}</FormLabel>
                      <FormControl>
                        <Input
                          inputMode="decimal"
                          placeholder={t('fromNearbyStations')}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <Button type="submit" disabled={plan.isPending}>
                {plan.isPending ? t('comparing') : t('findTheCheapestPurchase')}
              </Button>
            </form>
          </Form>
        )}
        {plan.data && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <PlanResult result={plan.data} />
          </motion.div>
        )}
      </CardContent>
    </Card>
  )
}
