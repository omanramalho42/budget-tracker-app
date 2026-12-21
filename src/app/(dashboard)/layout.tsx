import React from 'react'
import { Navbar } from '@/components/navbar'
import { WhatsNewBanner } from '@/components/whats-new-banner'
import { WhatsAppLiveSync } from '@/components/whatsapp-live-sync'
import { PushPrompt } from '@/components/push-prompt'

export default function DashLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="relative flex min-h-screen w-full flex-col">
      <WhatsAppLiveSync />
      <WhatsNewBanner />
      <PushPrompt />
      <Navbar />
      <div className="w-full">{children}</div>
    </div>
  )
}
