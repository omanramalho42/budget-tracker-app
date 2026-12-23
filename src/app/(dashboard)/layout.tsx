import React from 'react'
import { isAdmin } from '@/lib/admin'
import { Navbar } from '@/components/navbar'
import { WhatsNewBanner } from '@/components/whats-new-banner'
import { WhatsAppLiveSync } from '@/components/whatsapp-live-sync'
import { RegisterServiceWorker } from '@/components/register-service-worker'

export default async function DashLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // a conversa com o Monny ocupa só o que sobra da tela, com ou sem o aviso
    <div className="relative flex min-h-screen w-full flex-col has-[[data-fill-screen]]:h-dvh has-[[data-fill-screen]]:min-h-0">
      <RegisterServiceWorker />
      <WhatsAppLiveSync />
      <WhatsNewBanner />
      <Navbar isAdmin={await isAdmin()} />
      <div className="w-full has-[[data-fill-screen]]:min-h-0 has-[[data-fill-screen]]:flex-1">
        {children}
      </div>
    </div>
  )
}
