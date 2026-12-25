'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { GuideSteps, guideBold, StepGuide } from '@/components/step-guide'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

const PHONES = [
  { id: 'iphone', label: 'iPhone' },
  { id: 'android', label: 'Android' },
] as const

const GUIDES = {
  push: {
    iphone: [
      { key: 'push.iphone.install', art: 'instalar' },
      { key: 'push.iphone.enable', art: 'ativar' },
      { key: 'push.iphone.allow', art: 'liberar' },
    ],
    android: [
      { key: 'push.android.install', art: 'instalar' },
      { key: 'push.android.enable', art: 'ativar' },
      { key: 'push.android.allow', art: 'liberar' },
    ],
  },
  call: {
    iphone: [
      { key: 'call.any.contact', art: 'contato' },
      { key: 'call.iphone.ring', art: 'tocar' },
      { key: 'call.any.carrier', art: 'operadora' },
    ],
    android: [
      { key: 'call.any.contact', art: 'contato' },
      { key: 'call.android.ring', art: 'tocar' },
      { key: 'call.any.carrier', art: 'operadora' },
    ],
  },
} as const

/** Passo a passo do que liberar no celular, para o push ou para a ligação. */
export function PhoneGuide({
  about,
  caller = '',
  open,
  onOpenChange,
}: {
  about: keyof typeof GUIDES
  /** Número de onde o Monny liga. */
  caller?: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('PhoneGuide')
  const [phone, setPhone] = useState<string>('iphone')
  // só o navegador sabe qual é o aparelho
  useEffect(() => {
    if (/Android/i.test(navigator.userAgent)) setPhone('android')
  }, [])

  return (
    <StepGuide
      title={t(`${about}.title`)}
      open={open}
      onOpenChange={onOpenChange}
    >
      <Tabs value={phone} onValueChange={setPhone}>
        <TabsList className="h-11">
          {PHONES.map(({ id, label }) => (
            <TabsTrigger key={id} value={id} className="h-9 px-4">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {PHONES.map(({ id }) => (
          <TabsContent key={id} value={id} className="mt-4">
            <GuideSteps
              className="lg:grid-cols-3"
              steps={GUIDES[about][id].map(({ key, art }) => ({
                art,
                title: t(`${key}Title`),
                text: t.rich(`${key}Text`, { b: guideBold, caller }),
              }))}
            />
          </TabsContent>
        ))}
      </Tabs>
      {about === 'call' && (
        <p className="border-t pt-3">{t.rich('call.note', { b: guideBold })}</p>
      )}
    </StepGuide>
  )
}
