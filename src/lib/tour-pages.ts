export const TOUR_VERSION = 1

export const TOUR_PAGE_IDS = [
  'home', 'transactions', 'assistant', 'chat', 'savings', 'compare',
  'manage', 'settings', 'notifications', 'plans', 'admin', 'wizard', 'diagnosis', 'achievements', 'trail', 'friends',
] as const

export type TourPageId = (typeof TOUR_PAGE_IDS)[number]

export function tourPageForPath(pathname: string): TourPageId | null {
  if (pathname === '/') return 'home'
  if (pathname.startsWith('/assistente/conversa')) return 'chat'
  const routes: Record<string, TourPageId> = {
    '/transactions': 'transactions',
    '/assistente': 'assistant',
    '/cofrinho': 'savings',
    '/amigos': 'friends',
    '/economizar': 'compare',
    '/manage': 'manage',
    '/configuracoes': 'settings',
    '/notificacoes': 'notifications',
    '/planos': 'plans',
    '/admin': 'admin',
    '/wizard': 'wizard',
    '/diagnostico': 'diagnosis',
    '/conquistas': 'achievements',
    '/primeiros-passos': 'trail',
  }
  return routes[pathname] ?? null
}
