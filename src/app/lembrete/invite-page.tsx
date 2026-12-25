import type { ReactNode } from 'react'

/** Moldura das páginas de quem recebeu um convite, sem conta no app. */
export function InvitePage({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <main className="dark grid min-h-dvh place-items-center bg-[#1a0b47] px-5 py-12 font-[family-name:var(--font-geist-sans)] text-white">
      <div className="w-full max-w-md space-y-5 text-lg text-violet-100">
        <h1 className="text-balance break-words text-3xl font-black leading-[1.1] tracking-tight text-white">
          {title}
        </h1>
        {children}
      </div>
    </main>
  )
}
