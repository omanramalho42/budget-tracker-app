import type { ReactNode } from 'react'

import { Monny } from '@/components/monny'
import { cn } from '@/lib/utils'

/** Destaque discreto com o Monny, compartilhado entre análise e conversa. */
export function MonnyBanner({
  title,
  description,
  greeting,
  className,
  children,
}: {
  title: string
  description: string
  greeting: string
  className?: string
  children?: ReactNode
}) {
  return (
    <div
      className={cn(
        'relative isolate flex items-center justify-between gap-2 overflow-hidden rounded-2xl border bg-secondary/55 p-5 text-foreground sm:p-8',
        className,
      )}
    >
      <span
        aria-hidden
        className="absolute -right-20 -top-24 -z-10 size-80 rounded-full border border-border/40"
      />
      <span
        aria-hidden
        className="absolute -right-6 -top-10 -z-10 size-52 rounded-full border border-border/40"
      />
      <div className="min-w-0 max-w-sm flex-1 space-y-2">
        <h2 className="text-balance text-xl font-bold leading-tight sm:text-3xl">
          {title}
        </h2>
        <p className="text-pretty text-sm leading-snug text-muted-foreground">
          {description}
        </p>
        {children}
      </div>
      <div className="relative w-[42%] max-w-60 shrink-0 pt-5">
        <span className="absolute -left-1 top-0 z-10 rounded-2xl rounded-bl-sm bg-primary px-3 py-1 text-sm font-semibold text-primary-foreground shadow-md">
          {greeting}
        </span>
        <Monny className="aspect-[10/9] w-full" />
      </div>
    </div>
  )
}
