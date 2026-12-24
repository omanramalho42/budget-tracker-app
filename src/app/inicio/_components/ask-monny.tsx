'use client'

import { useEffect, useRef } from 'react'
import { useLocale, useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

import type { AskTexts } from './ask-monny-scene'
import styles from './ask-monny.module.css'
import { cartoon } from './cartoon-font'

const PLANE = 'M2 2.5 18.5 10 2 17.5l2.4-6L12 10 4.4 8.5z'

function Plane() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path d={PLANE} />
    </svg>
  )
}

/** A pessoa manda mensagens prontas e o Monny pega o celular para responder. */
export function AskMonny() {
  const t = useTranslations('Landing')
  const locale = useLocale()
  const section = useRef<HTMLElement>(null)

  useEffect(() => {
    const control = new AbortController()
    const { signal } = control
    const root = section.current!
    const part = <T extends HTMLElement = HTMLElement>(name: string) =>
      root.querySelector<T>(`[data-part=${name}]`)!
    const now = new Date()
    const date = new Intl.DateTimeFormat(locale, { dateStyle: 'short' })
    const brl = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'BRL',
    })
    const today = date.format(now)
    const first = date.format(new Date(now.getFullYear(), now.getMonth(), 1))
    const texts: AskTexts = {
      send: t('askSend'),
      again: t('askAgain'),
      online: t('askOnline'),
      typing: t('askTyping'),
      message: t('askMessage'),
      finished: t('askFinished'),
      day: t('askDay'),
      lines: {
        today: {
          ask: t('askToday'),
          reply: t('askTodayReply', {
            today,
            total: brl.format(58.9),
            groceries: brl.format(40),
            transport: brl.format(18.9),
          }),
          next: 'lunch',
        },
        lunch: {
          ask: t('askLunch'),
          reply: t('askLunchReply', { today, amount: brl.format(25) }),
          buttons: [
            { label: t('askConfirm'), step: 'confirm' },
            { label: t('askCancelEntry'), step: 'cancel' },
          ],
          next: 'confirm',
        },
        confirm: {
          ask: t('askConfirm'),
          reply: t('askConfirmReply', { today, amount: brl.format(25) }),
          next: 'month',
        },
        cancel: {
          ask: t('askCancelEntry'),
          reply: t('askCancelReply'),
          next: 'month',
        },
        month: {
          ask: t('askMonth'),
          reply: t('askMonthReply', {
            first,
            today,
            total: brl.format(1284.4),
            groceries: brl.format(642.3),
            food: brl.format(387.2),
            transport: brl.format(254.9),
          }),
        },
      },
    }
    // as imagens só são baixadas quando a seção está chegando
    const watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        watcher.disconnect()
        import('./ask-monny-scene')
          .then(({ startAsk }) => {
            if (signal.aborted) return
            startAsk(
              {
                inner: part('miolo'),
                stage: part('palco'),
                phone: part('cel'),
                phoneChat: part('cel').querySelector('section')!,
                phoneInput: part('cel').querySelector('footer')!,
                phoneText: part('cel').querySelector('footer span')!,
                buzzes: [part('bz1'), part('bz2')],
                alarm: part('epa'),
                status: part('estado'),
                chat: part('conversa'),
                field: part('campo'),
                send: part<HTMLButtonElement>('enviar'),
                sendLabel: part('enviar').querySelector('span')!,
                plane: part('voa'),
                glass: part('vidro'),
                screen: part('tela'),
                sounds: [part('toc1'), part('toc2')],
                rings: [part('onda1'), part('onda2')],
              },
              styles,
              texts,
              { signal, locale },
            )
          })
          .catch((error) => console.warn('Conversa indisponível', error))
      },
      { rootMargin: '100% 0px' },
    )
    watcher.observe(root)
    return () => {
      watcher.disconnect()
      control.abort()
    }
  }, [locale, t])

  const sound = cn(styles.som, cartoon.className)
  return (
    <section ref={section} id={styles.secao} aria-labelledby="monny-titulo">
      <div data-part="miolo" id={styles.miolo}>
        <div id={styles.topo}>
          <h2 id="monny-titulo">{t('chatTitle')}</h2>
          <p>{t('askText')}</p>
        </div>
        <div
          data-part="palco"
          id={styles.palco}
          role="img"
          aria-label={t('askPicture')}
        >
          <div data-part="bz1" className={sound} aria-hidden>
            {t('askBuzz')}
          </div>
          <div data-part="bz2" className={sound} aria-hidden>
            {t('askBuzz')}
          </div>
          <div data-part="epa" id={styles.epa} className={sound} aria-hidden>
            !
          </div>
          <div data-part="cel" id={styles.cel} aria-hidden>
            <div>
              <header>{t('askYou')}</header>
              <section />
              <footer>
                <span />
                <i>
                  <Plane />
                </i>
              </footer>
            </div>
          </div>
        </div>
        <div id={styles.monitor}>
          <div data-part="tela" id={styles.tela}>
            <div id={styles.app}>
              <header>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/monny/rosto.webp" alt="" width={44} height={44} />
                <div>
                  <b>Monny</b>
                  <span data-part="estado">{t('askOnline')}</span>
                </div>
              </header>
              <ul
                data-part="conversa"
                id={styles.conversa}
                role="log"
                aria-label={t('askLog')}
                tabIndex={0}
              />
              <div id={styles.barra}>
                <div data-part="campo" id={styles.campo}>
                  {t('askToday')}
                </div>
                <button data-part="enviar" id={styles.enviar} type="button">
                  <span>{t('askSend')}</span>
                  <Plane />
                </button>
              </div>
              <div data-part="vidro" id={styles.vidro} aria-hidden>
                <i data-part="onda1" />
                <i data-part="onda2" />
                <div data-part="toc1" className={sound}>
                  {t('askKnock')}
                </div>
                <div data-part="toc2" className={sound}>
                  {t('askKnock')}
                </div>
              </div>
            </div>
          </div>
          <div id={styles.pe} />
          <p id={styles.nota}>{t('chatSample')}</p>
        </div>
        <div data-part="voa" id={styles.voa} aria-hidden>
          <Plane />
        </div>
      </div>
    </section>
  )
}
