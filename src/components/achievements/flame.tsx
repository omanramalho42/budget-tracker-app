import { useId } from 'react'

import { cn } from '@/lib/utils'

/** Chama da sequência. Apagada quando não há sequência. */
export function Flame({
  lit = true,
  className,
}: {
  lit?: boolean
  className?: string
}) {
  const id = useId()
  return (
    <svg
      viewBox="0 0 64 76"
      aria-hidden
      className={cn('shrink-0', !lit && 'opacity-50 grayscale', className)}
    >
      <defs>
        <linearGradient id={`${id}a`} x1="0.4" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#ffb36b" />
          <stop offset="0.45" stopColor="#ff6a26" />
          <stop offset="1" stopColor="#f5301f" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0.7" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#ffd3b0" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id}a)`}
        d="M31 1c4 12-3 18-10 26C13 36 4 41 4 53c0 14 12 22 28 22s28-9 28-24c0-9-4-16-8-22-1 6-4 10-9 10-7 0-7-7-5-14C40 16 39 7 31 1Z"
      />
      <path
        fill={`url(#${id}b)`}
        d="M46 47c-3 4-8 4-11 1-3-2-3-5-2-9-8 3-15 10-15 18 0 7 6 12 14 12s14-5 14-13c0-3 0-6 0-9Z"
      />
    </svg>
  )
}
