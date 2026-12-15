import React from 'react'
import { Navbar } from '@/components/navbar'
import { WhatsNewBanner } from '@/components/whats-new-banner'

export default function DashLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="relative flex min-h-screen w-full flex-col">
      <WhatsNewBanner />
      <Navbar />
      <div className="w-full">{children}</div>
    </div>
  )
}
