import localFont from 'next/font/local'

/** Letras de quadrinho dos sons e exclamações. */
export const cartoon = localFont({
  src: '../../fonts/LuckiestGuy.woff2',
  preload: false,
  adjustFontFallback: false,
  fallback: ['Impact', 'sans-serif'],
})
