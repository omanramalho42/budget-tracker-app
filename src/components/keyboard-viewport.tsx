'use client'

import { useEffect } from 'react'

/**
 * No iPhone, o teclado empurra o que está fixo na tela e, ao fechar, às vezes
 * não devolve: a janela fica com o topo escondido. Enquanto a área visível for
 * outra, as janelas (.dialog-fit, em globals.css) se centralizam nela.
 */
export function KeyboardViewport() {
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const root = document.documentElement
    const update = () => {
      // com zoom, a pessoa escolheu o que ver
      const moved =
        Math.abs(viewport.scale - 1) < 0.01 &&
        (viewport.offsetTop > 1 ||
          window.innerHeight - viewport.height - viewport.offsetTop > 80)
      root.toggleAttribute('data-viewport-moved', moved)
      root.style.setProperty('--visible-top', `${viewport.offsetTop}px`)
      root.style.setProperty('--visible-height', `${viewport.height}px`)
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
    }
  }, [])
  return null
}
