'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { LocateFixed, MapPinOff } from 'lucide-react'
import { toast } from 'sonner'

import { OpenSharedPrices, SetSharedPrices } from '../../_actions/shared-prices'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Point } from '@/services/microservice/prices'

import BasketCard, { type BasketItem } from './basket-card'
import SearchCard, { type SearchFilter } from './search-card'
import StoreMapCard from './store-map-card'

const BASKET_KEY = 'economizar:lista'

export default function SavingsFinder() {
  const t = useTranslations('SavingsFinder')
  const queryClient = useQueryClient()
  const [origin, setOrigin] = useState<Point | null>(null)
  const [locating, setLocating] = useState(false)
  const [radiusKm, setRadiusKm] = useState(15)
  const [items, setItems] = useState<BasketItem[]>([])
  const [filter, setFilter] = useState<SearchFilter>({ query: '', kind: null })
  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
      .get('busca')
      ?.trim()
      .slice(0, 120)
    if (query && query.length >= 2) setFilter({ query, kind: null })
  }, [])

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(BASKET_KEY) ?? '[]')
      if (Array.isArray(saved)) setItems(saved)
    } catch {
      // lista ilegível: começa vazia
    }
  }, [])
  const changeItems = (next: BasketItem[]) => {
    setItems(next)
    localStorage.setItem(BASKET_KEY, JSON.stringify(next))
  }

  const status = useQuery({
    queryKey: ['shared-prices'],
    queryFn: () => OpenSharedPrices(),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  })
  const consent = useMutation({
    mutationFn: async (enabled: boolean) => {
      // uma consulta antiga não pode desfazer a escolha na tela
      await queryClient.cancelQueries({ queryKey: ['shared-prices'] })
      return SetSharedPrices(enabled)
    },
    onSuccess: (result) => {
      queryClient.setQueryData(['shared-prices'], result)
      toast.success(
        result === 'on'
          ? t('sharingTurnedOn')
          : t('sharingTurnedOffYourPricesWere'),
      )
    },
    onError: () => toast.error(t('couldntChangeThePermission')),
  })

  // cada pedido tem um número: só o último pode mudar a localização
  const locateRequest = useRef(0)
  const forgetLocation = () => {
    locateRequest.current++
    setLocating(false)
    setOrigin(null)
  }
  const locate = () => {
    if (!navigator.geolocation) {
      toast.error(t('thisBrowserDoesntProvideLocation'))
      return
    }
    const requestId = ++locateRequest.current
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (requestId !== locateRequest.current) return
        // três casas decimais: cerca de 100 m, sem indicar a porta de casa
        const round = (value: number) => Math.round(value * 1000) / 1000
        setOrigin({
          lat: round(coords.latitude),
          lng: round(coords.longitude),
        })
        setLocating(false)
      },
      () => {
        if (requestId !== locateRequest.current) return
        setLocating(false)
        toast.error(t('couldntGetYourLocationCheckThe'))
      },
      { timeout: 15_000, maximumAge: 5 * 60 * 1000 },
    )
  }

  const enabled = status.data === 'on'
  return (
    <main
      data-tour="page"
      className="mx-auto flex w-full max-w-screen-2xl flex-col gap-5 px-4 py-7 sm:px-6 lg:px-8"
    >
      <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold">{t('saveMoney')}</h1>
          <p className="text-muted-foreground">
            {t('compareRealPricesOfPurchasesAnd')}
          </p>
        </div>

        <div data-tour="compare-sharing" className="w-full xl:max-w-lg">
          <SkeletonWrapper isLoading={status.isLoading} fullWidth={false}>
            {status.isError ? (
              <Card className="rounded-2xl border-border/70 bg-card/80">
                <CardContent className="flex flex-wrap items-center gap-3 pt-6">
                  <p role="alert">{t('pricesAreUnavailableRightNow')}</p>
                  <Button variant="outline" onClick={() => status.refetch()}>
                    {t('tryAgain')}
                  </Button>
                </CardContent>
              </Card>
            ) : status.data === 'unavailable' ? (
              <Card>
                <CardContent className="pt-6">
                  {t('priceComparisonHasntBeenTurnedOn')}
                </CardContent>
              </Card>
            ) : (
              <Card className="rounded-2xl border-border/70 bg-card/90">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between gap-4 text-base">
                    <Label htmlFor="share-prices" className="text-base">
                      {t('shareMyPrices')}
                    </Label>
                    <Switch
                      id="share-prices"
                      checked={enabled}
                      disabled={consent.isPending || !status.data}
                      onCheckedChange={(checked) => consent.mutate(checked)}
                    />
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1 text-xs text-muted-foreground">
                  <p>{t('peopleWhoShareCanSeeEveryones')}</p>
                  <p>{t('youCanTurnThisOffWhenever')}</p>
                </CardContent>
              </Card>
            )}
          </SkeletonWrapper>
        </div>
      </div>

      {enabled && (
        <>
          <div
            data-tour="compare-location"
            className="flex flex-wrap items-center gap-3 text-sm"
          >
            <Button variant="outline" onClick={locate} disabled={locating}>
              <LocateFixed className="mr-2 h-4 w-4" />
              {locating
                ? t('locating')
                : origin
                  ? t('updateLocation')
                  : t('useMyLocation')}
            </Button>
            {origin ? (
              <>
                <Select
                  value={String(radiusKm)}
                  onValueChange={(value) => setRadiusKm(Number(value))}
                >
                  <SelectTrigger
                    className="w-36"
                    aria-label={t('maximumDistance')}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2, 5, 15, 30, 100].map((value) => (
                      <SelectItem key={value} value={String(value)}>
                        {t('upToKm', { value })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="ghost" onClick={forgetLocation}>
                  <MapPinOff className="mr-2 h-4 w-4" />
                  {t('dontUse')}
                </Button>
              </>
            ) : (
              <p className="text-muted-foreground">
                {t('withoutItDistanceAndFuelCant')}
              </p>
            )}
          </div>
          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(340px,0.8fr)_minmax(0,1.2fr)]">
            <div
              data-tour="compare-search"
              className="min-w-0 xl:col-start-1 xl:row-start-1"
            >
              <SearchCard
                origin={origin}
                radiusKm={radiusKm}
                filter={filter}
                onFilter={setFilter}
                onAdd={(name) => {
                  if (items.some((item) => item.name === name)) {
                    toast.info(t('thisProductIsAlreadyOnThe'))
                    return
                  }
                  if (items.length >= 30) {
                    toast.error(t('theListTakesUpTo30'))
                    return
                  }
                  changeItems([...items, { name, quantity: 1 }])
                  toast.success(t('addedToTheList'))
                }}
              />
            </div>
            <div
              data-tour="compare-map"
              className="min-w-0 xl:col-start-2 xl:row-span-2 xl:row-start-1"
            >
              <StoreMapCard
                origin={origin}
                radiusKm={radiusKm}
                items={items}
                filter={filter}
                onClearFilter={() => setFilter({ query: '', kind: null })}
              />
            </div>
            <div className="min-w-0 xl:col-start-1 xl:row-start-2">
              <BasketCard
                items={items}
                onChange={changeItems}
                origin={origin}
                radiusKm={radiusKm}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {t('pricesFromPastPurchasesMayHave')}{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              {t('openstreetmap')}
            </a>
            .{' '}
            <a
              href="https://www.openstreetmap.org/fixthemap"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              {t('fixTheMap')}
            </a>
          </p>
        </>
      )}
    </main>
  )
}
