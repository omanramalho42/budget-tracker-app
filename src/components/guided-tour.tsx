'use client'

import Image from 'next/image'
import { useUser } from '@clerk/nextjs'
import { useLocale } from 'next-intl'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EVENTS, Joyride, STATUS, type Step, type TooltipRenderProps } from 'react-joyride'
import { tourDefinition, type TourLanguage } from '@/lib/tour-definitions'
import { TOUR_VERSION, tourPageForPath } from '@/lib/tour-pages'

const labels = {
  pt: { back: 'Voltar', next: 'Próximo', last: 'Concluir', skip: 'Pular guia', progress: 'Etapa' },
  en: { back: 'Back', next: 'Next', last: 'Finish', skip: 'Skip tour', progress: 'Step' },
  es: { back: 'Volver', next: 'Siguiente', last: 'Terminar', skip: 'Omitir guía', progress: 'Paso' },
} as const

function TourTooltip({ backProps, index, isLastStep, primaryProps, size, skipProps, step, tooltipProps }: TooltipRenderProps) {
  const locale = useLocale()
  const language: TourLanguage = locale.startsWith('en') ? 'en' : locale.startsWith('es') ? 'es' : 'pt'
  const t = labels[language]
  return (
    <div {...tooltipProps} className="w-[min(90vw,340px)] rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-2xl shadow-black/40 sm:p-5">
      <div className="flex items-start gap-3">
        <Image src="/monny/tour-guide.png" width={72} height={72} alt="" aria-hidden="true" className="size-16 shrink-0 object-contain" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Monny · {t.progress} {index + 1}/{size}</p>
          <h2 className="mt-1 text-base font-semibold leading-snug">{step.title}</h2>
        </div>
      </div>
      <div className="mt-3 text-sm leading-6 text-muted-foreground">{step.content}</div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <button type="button" {...skipProps} className="min-h-11 rounded-xl px-2 text-sm text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">{t.skip}</button>
        <div className="flex gap-2">
          {index > 0 && <button type="button" {...backProps} className="min-h-11 rounded-xl border px-3 text-sm hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">{t.back}</button>}
          <button type="button" {...primaryProps} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">{isLastStep ? t.last : t.next}</button>
        </div>
      </div>
    </div>
  )
}

export function GuidedTour() {
  const { isLoaded, user } = useUser()
  const pathname = usePathname()
  const locale = useLocale()
  const language: TourLanguage = locale.startsWith('en') ? 'en' : locale.startsWith('es') ? 'es' : 'pt'
  const page = tourPageForPath(pathname)
  const [run, setRun] = useState(false)
  const [session, setSession] = useState(0)
  const timer = useRef<ReturnType<typeof setInterval>>()
  const replayed = useRef(false)
  const definition = useMemo(() => page ? tourDefinition(page, language) : null, [page, language])
  const steps = useMemo<Step[]>(() => definition ? definition.steps.map((item, index) => ({
    ...item,
    content: index === 0 ? `${definition.intro} ${item.content}` : item.content,
    placement: item.target === '[data-tour="page"]' ? 'center' as const : 'auto' as const,
  })) : [], [definition])

  useEffect(() => {
    setRun(false)
    if (!page || !isLoaded || !user) return
    let active = true
    replayed.current = false
    fetch('/api/user-tour', { cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!active || replayed.current || !data || data.completed?.[page] >= TOUR_VERSION) return
        timer.current = setInterval(() => {
          // o guia espera a pessoa fechar a janela aberta, como a comemoração do dia
          if (document.querySelector('[role=dialog][data-state=open]')) return
          // a trilha só tem o que mostrar depois de carregar
          if (page === 'trail' && !document.querySelector('[data-tour="trail-now"]')) return
          // o guia de Economizar é da comparação, e não da aba de metas
          if (page === 'compare' && !document.querySelector('[data-tour="compare-sharing"]')?.getClientRects().length) return
          clearInterval(timer.current)
          setSession((value) => value + 1)
          setRun(true)
        }, 850)
      })
      .catch(() => {})
    return () => { active = false; clearInterval(timer.current) }
  }, [page, isLoaded, user?.id])

  useEffect(() => {
    if (!page) return
    // o guia pedido agora dispensa o que esperava para abrir sozinho
    const replay = () => { replayed.current = true; clearInterval(timer.current); setSession((value) => value + 1); setRun(true) }
    window.addEventListener('budget:replay-tour', replay)
    return () => window.removeEventListener('budget:replay-tour', replay)
  }, [page])

  const finish = useCallback(() => {
    setRun(false)
    if (!page) return
    void fetch('/api/user-tour', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page }),
    }).catch(() => {})
  }, [page])

  if (!page || !user || !steps.length) return null
  return (
    <Joyride
      key={`${page}:${session}`}
      run={run}
      steps={steps}
      continuous
      scrollToFirstStep
      tooltipComponent={TourTooltip}
      options={{
        buttons: ['back', 'skip', 'primary'],
        skipBeacon: true,
        dismissKeyAction: 'next',
        overlayClickAction: false,
        overlayColor: 'rgba(4, 5, 9, 0.74)',
        spotlightPadding: 8,
        scrollOffset: 96,
        targetWaitTimeout: 3500,
        zIndex: 1000,
      }}
      onEvent={(event) => {
        if (event.type === EVENTS.TOUR_END && (event.status === STATUS.FINISHED || event.status === STATUS.SKIPPED)) finish()
      }}
    />
  )
}
