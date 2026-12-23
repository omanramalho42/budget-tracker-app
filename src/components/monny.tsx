import { cn } from '@/lib/utils'

/** Rosto do Monny em um círculo, para avatares e atalhos. */
export function MonnyFace({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'block shrink-0 overflow-hidden rounded-full bg-gradient-to-br from-violet-300 via-fuchsia-200 to-orange-200 dark:from-violet-900 dark:via-fuchsia-900 dark:to-orange-900',
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/monny/rosto.webp"
        alt=""
        width={160}
        height={160}
        className="size-full object-cover"
      />
    </span>
  )
}

/** Animação de "pensando": o Monny digita. */
export const TYPING_IMAGE = '/monny/digitando.webp'

/**
 * Monny de corpo inteiro. `--level`, de 0 a 1, é o volume da voz: ele estica e
 * encolhe enquanto fala. Quem usa define a variável em um elemento acima.
 */
export function Monny({
  mood = 'idle',
  className,
}: {
  mood?: 'idle' | 'listening' | 'thinking' | 'speaking'
  className?: string
}) {
  return (
    <span className={cn('relative block', className)}>
      <span
        aria-hidden
        className="absolute inset-[8%] rounded-full bg-gradient-to-br from-violet-500/50 via-fuchsia-500/40 to-orange-400/50 blur-2xl"
        style={{ transform: 'scale(calc(1 + var(--level, 0) * 0.5))' }}
      />
      <picture>
        {mood === 'thinking' && (
          <source
            srcSet={TYPING_IMAGE}
            media="(prefers-reduced-motion: no-preference)"
          />
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/monny/monny.webp"
          alt=""
          width={960}
          height={868}
          className={cn('monny relative h-full w-full object-contain', mood)}
        />
      </picture>
    </span>
  )
}
