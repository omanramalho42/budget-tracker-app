import { FIRE_LEVELS, fireLevel } from '@/lib/achievements'
import { monnyArt } from '@/lib/monny-art'
import { cn } from '@/lib/utils'

/** O Monny de cada dia da sequência, de apagado (0) a em chamas (7). */
export const fireArt = (streak: number) => monnyArt().fire(fireLevel(streak))

/** Na comemoração, cada semana completa e os dias depois da primeira têm arte própria. */
export const partyArt = (streak: number) =>
  streak && streak % FIRE_LEVELS === 0
    ? monnyArt().torch
    : streak > FIRE_LEVELS
      ? monnyArt().blaze
      : fireArt(streak)

export function FireMonny({
  src,
  className,
}: {
  src: string
  className?: string
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className={cn('object-contain', className)} />
  )
}
