import type { MetadataRoute } from 'next'

import { quickPath } from '@/lib/quick-link'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Budget Tracker',
    short_name: 'Budget Tracker',
    description: 'Acompanhe transações, orçamentos e alertas de gastos.',
    lang: 'pt-BR',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#0c0d10',
    theme_color: '#0c0d10',
    // ao segurar o ícone do app instalado no Android
    shortcuts: [
      {
        name: 'Novo gasto',
        url: quickPath('expanse'),
        icons: [{ src: '/logo-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Nova entrada',
        url: quickPath('income'),
        icons: [{ src: '/logo-192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
    icons: [
      { src: '/logo-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/logo-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/logo-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
