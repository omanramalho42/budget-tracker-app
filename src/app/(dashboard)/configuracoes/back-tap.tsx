'use client'

import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, Smartphone } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { toast } from 'sonner'

import { guideBold, GuideSteps } from '@/components/step-guide'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  opensQuick,
  quickPath,
  setOpensQuick,
  type QuickType,
} from '@/lib/quick-link'
import { cn } from '@/lib/utils'

const COPIED_MS = 2_500
/** Endereço da Apple que abre o app Atalhos em um atalho novo. */
const NEW_SHORTCUT = 'shortcuts://create-shortcut'
const PHONES = ['iphone', 'pixel', 'android'] as const
type Phone = (typeof PHONES)[number]
/** Onde cada fabricante esconde o gesto. */
const BRANDS = ['samsung', 'motorola', 'xiaomi', 'other'] as const

const currentPhone = (): Phone => {
  const { userAgent } = navigator
  if (/Pixel/.test(userAgent)) return 'pixel'
  return /Android/.test(userAgent) ? 'android' : 'iphone'
}

/** Como abrir o lançamento rápido com toques atrás do celular. */
export function BackTap({ links }: { links: Record<QuickType, string> }) {
  const t = useTranslations('BackTap')
  const [phone, setPhone] = useState<Phone>('iphone')
  // só o navegador sabe qual é o aparelho
  useEffect(() => setPhone(currentPhone()), [])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Smartphone aria-hidden className="size-5 shrink-0 text-primary" />
          {t('title')}
        </CardTitle>
        <CardDescription className="max-w-prose">
          {t('description')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 text-sm">
        <div
          role="group"
          aria-label={t('phone')}
          className="grid max-w-md grid-cols-3 gap-1 rounded-xl bg-muted p-1"
        >
          {PHONES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={phone === value}
              onClick={() => setPhone(value)}
              className={cn(
                'min-h-11 rounded-lg px-2 font-medium text-muted-foreground transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                phone === value && 'bg-background text-foreground shadow-sm',
              )}
            >
              {t(`phones.${value}`)}
            </button>
          ))}
        </div>
        {phone === 'iphone' ? (
          <Iphone links={links} />
        ) : (
          <Android phone={phone} />
        )}
        <div className="flex flex-wrap items-center gap-3 border-t pt-4">
          <p className="min-w-0 flex-1 basis-56 text-muted-foreground">
            {t('tryText')}
          </p>
          <Button variant="outline" className="h-11" asChild>
            <Link href={quickPath('expanse')}>{t('try')}</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function Iphone({ links }: { links: Record<QuickType, string> }) {
  const t = useTranslations('BackTap')
  const [copied, setCopied] = useState<QuickType | null>(null)
  const [iphone, setIphone] = useState(false)
  useEffect(() => setIphone(/iPhone/.test(navigator.userAgent)), [])
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(null), COPIED_MS)
    return () => window.clearTimeout(timer)
  }, [copied])
  const copy = async (type: QuickType) => {
    try {
      await navigator.clipboard.writeText(links[type])
      setCopied(type)
    } catch {
      toast.error(t('copyFailed'))
    }
  }
  const rich = { b: guideBold, expanse: t('expanse'), income: t('income') }
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        {(['expanse', 'income'] as const).map((type) => (
          <div key={type} className="space-y-2">
            <label htmlFor={`quick-link-${type}`} className="font-medium">
              {t(type)}
            </label>
            <div className="flex gap-2">
              <Input
                id={`quick-link-${type}`}
                readOnly
                value={links[type]}
                onFocus={(event) => event.target.select()}
                className="h-11 min-w-0 flex-1 text-base sm:text-sm"
              />
              <Button
                type="button"
                variant={type === 'expanse' ? 'default' : 'outline'}
                className="h-11 gap-2"
                onClick={() => copy(type)}
              >
                {copied === type ? (
                  <Check aria-hidden className="size-4" />
                ) : (
                  <Copy aria-hidden className="size-4" />
                )}
                <span aria-live="polite">
                  {t(copied === type ? 'copied' : 'copy')}
                </span>
              </Button>
            </div>
          </div>
        ))}
      </div>
      <GuideSteps
        className="lg:grid-cols-3"
        steps={[
          {
            art: 'atalho-link',
            title: t('shortcutTitle'),
            text: (
              <>
                {t.rich('shortcutText', rich)}
                {iphone && (
                  <Button variant="outline" className="mt-3 h-11" asChild>
                    <a href={NEW_SHORTCUT}>
                      {t('openShortcuts')}
                      <ExternalLink aria-hidden className="ml-2 size-4" />
                    </a>
                  </Button>
                )}
              </>
            ),
          },
          {
            art: 'liberar',
            title: t('gestureTitle'),
            text: t.rich('gestureText', rich),
          },
          { art: 'toque-iphone', title: t('useTitle'), text: t('useText') },
        ]}
      />
      <div className="space-y-2 text-muted-foreground">
        <p className="max-w-prose">{t('browserNote')}</p>
        <p className="max-w-prose">{t('phonesNote')}</p>
      </div>
    </>
  )
}

function Android({ phone }: { phone: 'pixel' | 'android' }) {
  const t = useTranslations('BackTap')
  const [direct, setDirect] = useState(false)
  useEffect(() => setDirect(opensQuick()), [])
  const rich = { b: guideBold }
  return (
    <>
      <GuideSteps
        className="lg:grid-cols-4"
        steps={[
          {
            art: 'instalar',
            title: t('installTitle'),
            text: t.rich('installText', rich),
          },
          {
            art: 'abrir-direto',
            title: t('directTitle'),
            text: t('directText'),
          },
          {
            art: 'liberar',
            title: t('androidGestureTitle'),
            text: t.rich(
              phone === 'pixel' ? 'pixelGesture' : 'androidGesture',
              rich,
            ),
          },
          {
            art: `toque-${phone}`,
            title: t('useTitle'),
            text: t(phone === 'pixel' ? 'pixelUse' : 'androidUse'),
          },
        ]}
      />
      <label className="flex min-h-14 items-center gap-4 rounded-xl border p-4">
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{t('direct')}</span>
          <span className="block text-muted-foreground">{t('directHint')}</span>
        </span>
        <Switch
          checked={direct}
          onCheckedChange={(on) => {
            if (setOpensQuick(on)) setDirect(on)
            else toast.error(t('directFailed'))
          }}
        />
      </label>
      {phone === 'android' ? (
        <dl className="grid gap-4 sm:grid-cols-2">
          {BRANDS.map((brand) => (
            <div key={brand} className="rounded-xl bg-muted/50 p-4">
              <dt className="font-semibold">{t(`brands.${brand}`)}</dt>
              <dd className="mt-1 leading-relaxed text-muted-foreground">
                {t.rich(`brands.${brand}Text`, rich)}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="max-w-prose text-muted-foreground">{t('pixelNote')}</p>
      )}
      <p className="max-w-prose text-muted-foreground">
        {t.rich('iconNote', rich)}
      </p>
    </>
  )
}
