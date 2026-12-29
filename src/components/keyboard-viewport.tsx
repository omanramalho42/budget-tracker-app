'use client'

import { useEffect } from 'react'

/** Campos que não abrem o teclado: data e hora abrem um seletor próprio. */
const NO_KEYBOARD =
  /^(date|time|datetime-local|month|week|checkbox|radio|file|range|color|button|submit|reset|image)$/

const isTyping = () => {
  const field = document.activeElement
  if (field instanceof HTMLInputElement) return !NO_KEYBOARD.test(field.type)
  return (
    field instanceof HTMLTextAreaElement ||
    (field instanceof HTMLElement && field.isContentEditable)
  )
}

/**
 * No iPhone, o teclado empurra o que está fixo na tela e, ao fechar, às vezes
 * não devolve nem a posição nem a altura. Enquanto a área visível for outra, as
 * janelas (.dialog-fit, em globals.css) se centralizam nela.
 */
export function KeyboardViewport() {
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const root = document.documentElement
    const update = () => {
      // com a tela deslocada, o iPhone corta o que é fixo no fim da página
      const left = window.innerHeight - viewport.offsetTop
      // sem teclado, a altura informada pode ser a de quando ele estava aberto
      const height = isTyping() ? Math.min(viewport.height, left) : left
      // com zoom, a pessoa escolheu o que ver
      const moved =
        Math.abs(viewport.scale - 1) < 0.01 &&
        (viewport.offsetTop > 1 || window.innerHeight - height > 80)
      root.toggleAttribute('data-viewport-moved', moved)
      root.style.setProperty('--visible-top', `${viewport.offsetTop}px`)
      root.style.setProperty('--visible-height', `${height}px`)
    }
    // o teclado fecha aos poucos, e o último aviso do iPhone pode não vir
    let timers: number[] = []
    const settle = () => {
      timers.forEach(window.clearTimeout)
      timers = [0, 150, 400, 800].map((delay) =>
        window.setTimeout(() => {
          // uma rolagem mínima faz o iPhone recolocar a página no lugar
          if (!isTyping() && viewport.offsetTop > 1) {
            window.scrollBy(0, 1)
            window.scrollBy(0, -1)
          }
          update()
        }, delay),
      )
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    document.addEventListener('focusin', settle)
    document.addEventListener('focusout', settle)
    return () => {
      timers.forEach(window.clearTimeout)
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      document.removeEventListener('focusin', settle)
      document.removeEventListener('focusout', settle)
    }
  }, [])
  return null
}
