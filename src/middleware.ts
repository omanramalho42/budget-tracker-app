import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'

import { landingRedirect } from '@/lib/landing-redirect'

// Rotas acessadas via navegador, sem exigir sessão (páginas públicas)
const isPublicRoute = createRouteMatcher(['/', '/inicio', '/sign-in(.*)', '/sign-up(.*)', '/sso-callback', '/forgot-password', '/termos-de-servico', '/lista/(.*)', '/api/lista/sair', '/lembrete/(.*)', '/api/lembrete/parar', '/convite/(.*)'])

// Rotas server-to-server: autenticadas por client_secret/access_token
// no corpo/header da própria request, NUNCA por sessão Clerk.
// Também cobre os links de e-mail de confirmação de vínculo, que são
// clicados fora de qualquer sessão logada.
const isServerToServerRoute = createRouteMatcher([
  '/api/twilio/whatsapp', // assinatura do Twilio
  '/api/twilio/erros', // idem
  '/api/twilio/lembretes', // idem
  '/api/twilio/lembretes/entrega', // idem
  '/api/inngest', // assinatura do Inngest
  '/api/stripe/webhook', // assinatura da Stripe
  '/api/instagram/webhook', // assinatura da Meta
  '/api/internal(.*)', // legado, se ainda usado
  '/api/oauth/token', // troca code por token — chamada do backend do Habits
  '/api/oauth/register(.*)', // dynamic client registration
  '/api/external(.*)', // consulta de categories/expenses/incomes via access_token
  '/api/oauth/link-status', // polling do Habits sobre confirmação por e-mail
  '/account-link/confirm', // clique no e-mail — sem sessão
  '/account-link/decline', // idem
])

const isLocalVoiceWorker = createRouteMatcher(['/api/inngest/voice-dev'])

export default clerkMiddleware(async (auth, request) => {
  // sem sessão, o endereço principal mostra a página pública
  if (request.nextUrl.pathname === '/' && !(await auth()).userId) {
    return NextResponse.rewrite(new URL('/inicio' + request.nextUrl.search, request.url))
  }
  if (
    isPublicRoute(request) ||
    isServerToServerRoute(request) ||
    (process.env.NODE_ENV === 'development' && isLocalVoiceWorker(request))
  ) {
    return
  }
  // sem sessão, as páginas do app levam primeiro à página pública
  const landing = landingRedirect(request.method, request.nextUrl)
  if (landing && !(await auth()).userId) return NextResponse.redirect(landing)
  await auth.protect()
})

export const config = {
  matcher: [
    '/((?!_next|pdfjs/|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp4|wav|bin)).*)',
    '/(api|trpc)(.*)',
  ],
}
