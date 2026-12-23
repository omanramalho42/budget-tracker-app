'use client'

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
  const queryClient = useQueryClient()
  const [origin, setOrigin] = useState<Point | null>(null)
  const [locating, setLocating] = useState(false)
  const [radiusKm, setRadiusKm] = useState(15)
  const [items, setItems] = useState<BasketItem[]>([])
  const [filter, setFilter] = useState<SearchFilter>({ query: '', kind: null })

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
          ? 'Compartilhamento ativado'
          : 'Compartilhamento desativado. Seus preços foram apagados.',
      )
    },
    onError: () => toast.error('Não foi possível mudar a autorização'),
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
      toast.error('Este navegador não informa a localização')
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
        toast.error('Não consegui sua localização. Confira a permissão.')
      },
      { timeout: 15_000, maximumAge: 5 * 60 * 1000 },
    )
  }

  const enabled = status.data === 'on'
  return (
    <main className="mx-auto flex w-full max-w-screen-lg flex-col gap-4 px-4 py-6 sm:px-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Economizar</h1>
        <p className="text-muted-foreground">
          Compare preços reais de compras e serviços perto de você
        </p>
      </div>

      <SkeletonWrapper isLoading={status.isLoading} fullWidth={false}>
        {status.isError ? (
          <Card>
            <CardContent className="flex flex-wrap items-center gap-3 pt-6">
              <p role="alert">Os preços estão fora do ar no momento.</p>
              <Button variant="outline" onClick={() => status.refetch()}>
                Tentar de novo
              </Button>
            </CardContent>
          </Card>
        ) : status.data === 'unavailable' ? (
          <Card>
            <CardContent className="pt-6">
              A comparação de preços ainda não foi ativada neste servidor.
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-4 text-lg">
                <Label htmlFor="share-prices" className="text-lg">
                  Compartilhar meus preços
                </Label>
                <Switch
                  id="share-prices"
                  checked={enabled}
                  disabled={consent.isPending || !status.data}
                  onCheckedChange={(checked) => consent.mutate(checked)}
                />
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>
                Quem compartilha pode consultar os preços de todos. Dos seus
                cupons com CNPJ, vão só a loja, o item e seu tipo, o preço
                unitário e a data. Em serviços, vai também o detalhe, como o
                modelo do carro, sem a placa. Os outros veem esses dados sem o
                seu nome, e nunca o total da compra.
              </p>
              <p>
                Você pode desativar quando quiser, e tudo o que compartilhou é
                apagado.
              </p>
            </CardContent>
          </Card>
        )}
      </SkeletonWrapper>

      {enabled && (
        <>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Button variant="outline" onClick={locate} disabled={locating}>
              <LocateFixed className="mr-2 h-4 w-4" />
              {locating
                ? 'Localizando…'
                : origin
                  ? 'Atualizar localização'
                  : 'Usar minha localização'}
            </Button>
            {origin ? (
              <>
                <Select
                  value={String(radiusKm)}
                  onValueChange={(value) => setRadiusKm(Number(value))}
                >
                  <SelectTrigger className="w-36" aria-label="Distância máxima">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2, 5, 15, 30, 100].map((value) => (
                      <SelectItem key={value} value={String(value)}>
                        Até {value} km
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="ghost" onClick={forgetLocation}>
                  <MapPinOff className="mr-2 h-4 w-4" />
                  Não usar
                </Button>
              </>
            ) : (
              <p className="text-muted-foreground">
                Sem ela, não dá para calcular distância e combustível. Ela é
                aproximada e não fica guardada.
              </p>
            )}
          </div>
          <StoreMapCard
            origin={origin}
            radiusKm={radiusKm}
            items={items}
            filter={filter}
            onClearFilter={() => setFilter({ query: '', kind: null })}
          />
          <SearchCard
            origin={origin}
            radiusKm={radiusKm}
            filter={filter}
            onFilter={setFilter}
            onAdd={(name) => {
              if (items.some((item) => item.name === name)) {
                toast.info('Esse produto já está na lista')
                return
              }
              if (items.length >= 30) {
                toast.error('A lista aceita até 30 produtos')
                return
              }
              changeItems([...items, { name, quantity: 1 }])
              toast.success('Adicionado à lista')
            }}
          />
          <BasketCard
            items={items}
            onChange={changeItems}
            origin={origin}
            radiusKm={radiusKm}
          />
          <p className="text-xs text-muted-foreground">
            Preços de compras passadas podem ter mudado. Distâncias são
            estimadas, os tempos são de carro, sem contar o trânsito, e a
            marcação de uma loja pode ser só aproximada. Para calcular o
            trajeto, o serviço de rotas recebe e registra a sua posição
            aproximada, sem saber quem você é. O OpenFreeMap, que desenha o
            mapa, sabe qual região você está vendo. Mapa, rotas e localização
            das lojas: ©{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              OpenStreetMap
            </a>
            .{' '}
            <a
              href="https://www.openstreetmap.org/fixthemap"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              Corrigir o mapa
            </a>
          </p>
        </>
      )}
    </main>
  )
}
