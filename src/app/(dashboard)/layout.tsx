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
    <div className="relative flex min-h-screen w-full flex-col">
      <RegisterServiceWorker />
      <WhatsAppLiveSync />
      <WhatsNewBanner />
      <Navbar isAdmin={await isAdmin()} />
      <div className="w-full">{children}</div>
    </div>
  )
}
