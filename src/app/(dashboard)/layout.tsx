import React from 'react'
import { isAdmin } from '@/lib/admin'
import { getVapidConfig } from '@/lib/push-config'
import { Celebration } from '@/components/achievements/celebration'
import { CallIsland } from '@/components/monny-call/call-island'
import { VoiceCallProvider } from '@/components/monny-call/voice-call-provider'
import { MonnyButton } from '@/components/monny-button'
import { Navbar } from '@/components/navbar'
import { QuickLaunch } from '@/components/quick-launch'
import { PlansDialogProvider } from '@/components/plans/plans-dialog'
import { WhatsNewBanner } from '@/components/whats-new-banner'
import { MonnyPreviousDay } from '@/components/monny-previous-day'
import { previousDaySummary } from '@/lib/previous-day-summary'
import { WhatsAppLiveSync } from '@/components/whatsapp-live-sync'
import { RegisterServiceWorker } from '@/components/register-service-worker'
import { RouteReveal } from '@/components/screen-transition'

export default async function DashLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const summary = await previousDaySummary()
  return (
    // a conversa com o Monny ocupa só o que sobra da tela, com ou sem o aviso
    <PlansDialogProvider>
      <VoiceCallProvider>
        <div className="relative flex min-h-screen w-full flex-col has-[[data-fill-screen]]:h-dvh has-[[data-fill-screen]]:min-h-0">
          <RegisterServiceWorker publicKey={getVapidConfig()?.publicKey} />
          <RouteReveal />
          <QuickLaunch />
          <WhatsAppLiveSync />
          <WhatsNewBanner />
          <MonnyPreviousDay summary={summary} />
          <Navbar isAdmin={await isAdmin()} />
          <CallIsland />
          {/* o espaço embaixo deixa o fim da página livre do botão do Monny */}
          <div className="w-full pb-20 has-[[data-fill-screen]]:min-h-0 has-[[data-fill-screen]]:flex-1 has-[[data-fill-screen]]:pb-0">
            {children}
          </div>
          <MonnyButton />
          <Celebration />
        </div>
      </VoiceCallProvider>
    </PlansDialogProvider>
  )
}
