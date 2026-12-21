import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Budget Tracker - Laboratório de finanças',
    short_name: 'Budget Tracker',
    description: 'Gerencie suas finanças e despesas de forma dinâmica',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#0a052b',
    theme_color: '#0a052b',
    lang: 'pt-BR',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
