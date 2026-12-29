import { User } from 'lucide-react'

import { cn } from '@/lib/utils'

import styles from './goal-joined.module.css'

// posição (%), cor e atraso (s): cai depois que a pessoa entra no cofrinho
const CONFETTI = Array.from({ length: 28 }, (_, index) => ({
  left: (index * 37) % 100,
  background: ['#fbbf24', '#f472b6', '#38bdf8', '#34d399', '#a78bfa'][
    index % 5
  ],
  animationDelay: `${1.6 + ((index * 13) % 28) / 14}s`,
}))

export function Confetti() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {CONFETTI.map(({ left, ...look }) => (
        <i
          key={left}
          className={styles.confetti}
          style={{ left: `${left}%`, ...look }}
        />
      ))}
    </span>
  )
}

/** O Monny comemora enquanto a pessoa cai dentro do cofrinho. */
export function GoalJoinedScene({
  person,
  me,
  className,
}: {
  person: { name: string; imageUrl?: string | null }
  /** De braços abertos para quem entra; acenando para quem já estava. */
  me: boolean
  className?: string
}) {
  return (
    <div
      aria-hidden
      className={cn('relative aspect-[4/3] w-full max-w-sm', className)}
    >
      <span className={styles.rays} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/monny/conversa/${me ? 'espera' : 'tchau'}.webp`}
        alt=""
        className={cn(
          'absolute bottom-0 left-0 object-contain object-left-bottom',
          me ? 'h-[88%] w-[78%]' : 'h-full w-[72%]',
          styles.monny,
        )}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/monny/ilha/porco.webp"
        alt=""
        className={cn('absolute bottom-0 right-0 w-[37%]', styles.piggy)}
      />
      <span
        className={cn(
          'absolute bottom-[52%] right-[12%] grid aspect-square w-[21%] place-items-center overflow-hidden rounded-full border-4 border-amber-300 bg-violet-600 text-3xl font-black text-white shadow-[0_0_24px_#fbbf2499]',
          styles.person,
        )}
      >
        {person.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={person.imageUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="size-full object-cover"
          />
        ) : (
          person.name.replace(/^@/, '').slice(0, 1).toUpperCase() || (
            <User className="size-1/2" />
          )
        )}
      </span>
    </div>
  )
}
