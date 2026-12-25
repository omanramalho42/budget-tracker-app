'use client'

import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { achievementsKey } from '@/components/achievements/use-achievements'
import { useTrail } from '@/components/trail/use-trail'
import { Skeleton } from '@/components/ui/skeleton'
import type { TrailStep } from '@/lib/trail'

import { LoadFailed } from '../../conquistas/_components/load-failed'
import { CurrentStep } from './current-step'
import { TrailPath } from './trail-path'

export function TrailView() {
  const { trail, choices, isError, refetch } = useTrail()
  const client = useQueryClient()
  // passo adiado que a pessoa resolveu fazer agora, até ela voltar ao atual
  const [picked, setPicked] = useState<TrailStep | null>(null)
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
    // o passo pode ter sido feito em outra tela ou aparelho
    void client.invalidateQueries({ queryKey: achievementsKey })
  }, [client])

  if (mounted && !trail && isError)
    return <LoadFailed onRetry={() => refetch()} />
  if (!mounted || !trail || !choices)
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-96 rounded-3xl" />
        <Skeleton className="h-[40rem] rounded-3xl" />
      </div>
    )
  const waiting = trail.stages
    .flatMap(({ steps }) => steps)
    .some(({ key, state }) => key === picked && state === 'skipped')
  const step = waiting ? picked : trail.current
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <CurrentStep
        key={step}
        step={step}
        done={trail.done}
        total={trail.total}
        canSkip={!!step && !choices.skipped.includes(step)}
      />
      <TrailPath
        trail={trail}
        active={step}
        onPick={(key) => {
          setPicked(key)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />
    </div>
  )
}
