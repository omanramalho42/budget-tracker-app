'use client'

import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, Smartphone } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { guideBold } from '@/components/step-guide'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import type { QuickType } from '@/lib/quick-link'
import { cn } from '@/lib/utils'

const STEPS = ['shortcut', 'gesture', 'use'] as const
const COPIED_MS = 2_500
/** Endereço da Apple que abre o app Atalhos em um atalho novo. */
const NEW_SHORTCUT = 'shortcuts://create-shortcut'

/** Como abrir uma transação com dois toques nas costas do iPhone. */
export function BackTap({ links }: { links: Record<QuickType, string> }) {
  const t = useTranslations('BackTap')
  const [type, setType] = useState<QuickType>('expanse')
  const [copied, setCopied] = useState(false)
  const [iphone, setIphone] = useState(false)
  // só o navegador sabe qual é o aparelho
  useEffect(() => setIphone(/iPhone/.test(navigator.userAgent)), [])
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS)
    return () => window.clearTimeout(timer)
  }, [copied])

  const link = links[type]
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      toast.error(t('copyFailed'))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Smartphone aria-hidden className="size-5 text-primary" />
          {t('title')}
        </CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 text-sm">
        <div className="space-y-3">
          <div
            role="group"
            aria-label={t('opens')}
            className="grid max-w-sm grid-cols-2 gap-1 rounded-xl bg-muted p-1"
          >
            {(['expanse', 'income'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={type === value}
                onClick={() => {
                  setType(value)
                  setCopied(false)
                }}
                className={cn(
                  'min-h-11 rounded-lg px-2 font-medium text-muted-foreground transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                  type === value && 'bg-background text-foreground shadow-sm',
                )}
              >
                {t(value)}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              readOnly
              value={link}
              aria-label={t('link')}
              onFocus={(event) => event.target.select()}
              className="h-11 min-w-0 shrink-0 text-base sm:flex-1 sm:shrink sm:text-sm"
            />
            <Button type="button" className="h-11 gap-2" onClick={copy}>
              {copied ? (
                <Check aria-hidden className="size-4" />
              ) : (
                <Copy aria-hidden className="size-4" />
              )}
              <span aria-live="polite">{t(copied ? 'copied' : 'copy')}</span>
            </Button>
          </div>
        </div>

        <ol className="space-y-5">
          {STEPS.map((step, index) => (
            <li key={step} className="flex gap-3">
              <span
                aria-hidden
                className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
              >
                {index + 1}
              </span>
              <div className="min-w-0 space-y-1">
                <h3 className="pt-0.5 font-semibold">{t(`${step}Title`)}</h3>
                <p className="max-w-prose leading-relaxed text-muted-foreground">
                  {t.rich(`${step}Text`, { b: guideBold, name: t(type) })}
                </p>
                {step === 'shortcut' && iphone && (
                  <Button variant="outline" className="mt-2 h-11" asChild>
                    <a href={NEW_SHORTCUT}>
                      {t('openShortcuts')}
                      <ExternalLink aria-hidden className="ml-2 size-4" />
                    </a>
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ol>

        <div className="space-y-2 border-t pt-4 text-muted-foreground">
          <p className="max-w-prose">{t('browserNote')}</p>
          <p className="max-w-prose">{t('phonesNote')}</p>
        </div>
      </CardContent>
    </Card>
  )
}
