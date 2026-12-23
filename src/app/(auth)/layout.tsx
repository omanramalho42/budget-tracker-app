import { Logo } from '@/components/logo'
import type { ReactNode } from 'react'

export default function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#100e0d] bg-[radial-gradient(ellipse_at_50%_0%,#382315,transparent_60%)] px-5 py-10 text-[#faf5ee]">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center"><Logo /></div>
        {children}
      </div>
    </main>
  )
}
