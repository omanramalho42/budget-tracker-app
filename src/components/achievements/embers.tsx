import { cn } from '@/lib/utils'

import styles from './achievements.module.css'

// posição (%), tamanho (px), duração e atraso (s)
const EMBERS = [
  [12, 4, 7, 0],
  [22, 3, 9, 3.2],
  [31, 6, 8, 5.1],
  [39, 3, 6, 1.4],
  [47, 4, 7.5, 4.3],
  [55, 3, 9, 0.8],
  [63, 5, 6.5, 2.6],
  [71, 3, 8, 6],
  [80, 6, 9, 1.9],
  [89, 3, 7, 4.8],
] as const

/** Faíscas que sobem atrás da chama. */
export function Embers({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden',
        className,
      )}
    >
      {EMBERS.map(([left, size, duration, delay]) => (
        <i
          key={left}
          className={styles.ember}
          style={{
            left: `${left}%`,
            width: size,
            height: size,
            animationDuration: `${duration}s`,
            animationDelay: `-${delay}s`,
          }}
        />
      ))}
    </span>
  )
}
