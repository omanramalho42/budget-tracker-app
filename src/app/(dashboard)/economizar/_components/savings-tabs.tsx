'use client'

import { useEffect, useState } from 'react'
import { Search, ShoppingBag } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

import PurchaseFinder from './purchase-finder'
import SavingsFinder from './savings-finder'

/** Comparar preços de mercado e, na outra aba, procurar produtos para comprar. */
export default function SavingsTabs() {
  const t = useTranslations('SavingsFinder')
  const [tab, setTab] = useState('precos')
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('aba') === 'comprar')
      setTab('comprar')
  }, [])
  useEffect(() => {
    // o guia pedido de novo aponta para partes da comparação
    const showPrices = () => setTab('precos')
    window.addEventListener('budget:replay-tour', showPrices)
    return () => window.removeEventListener('budget:replay-tour', showPrices)
  }, [])

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <div className="mx-auto w-full max-w-screen-2xl px-4 pt-5 sm:px-6 lg:px-8">
        <TabsList className="h-11">
          <TabsTrigger value="precos" className="h-9 gap-2">
            <Search aria-hidden className="size-4" />
            {t('pricesTab')}
          </TabsTrigger>
          <TabsTrigger value="comprar" className="h-9 gap-2">
            <ShoppingBag aria-hidden className="size-4" />
            {t('buyTab')}
          </TabsTrigger>
        </TabsList>
      </div>
      {/* continua montada, para a busca não se perder ao trocar de aba */}
      <TabsContent
        value="precos"
        forceMount
        className="mt-0 data-[state=inactive]:hidden"
      >
        <SavingsFinder />
      </TabsContent>
      <TabsContent value="comprar" className="mt-0">
        <PurchaseFinder />
      </TabsContent>
    </Tabs>
  )
}
