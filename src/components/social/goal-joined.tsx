'use client'

import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

import { GetGoalJoin } from '@/app/(dashboard)/_actions/social'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { dropParam } from '@/lib/drop-param'
import { cn } from '@/lib/utils'

import { Confetti, GoalJoinedScene } from './goal-joined-scene'
import styles from './goal-joined.module.css'

export type GoalJoin = {
  /** Quem entrou. */
  person: { name: string; imageUrl: string | null }
  goal: string
  /** Quem está vendo é quem entrou. */
  me: boolean
}

const button =
  'flex min-h-12 w-full items-center justify-center rounded-full bg-white font-bold text-[#1a0b47] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** Comemora a entrada de alguém em um cofrinho em conjunto. */
export function GoalJoinedParty({
  join: { person, goal, me },
  onClose,
}: {
  join: GoalJoin
  onClose: () => void
}) {
  const t = useTranslations('Social')
  const name = person.name || t('someone')
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        className={cn(
          'dialog-fit-full flex h-dvh max-w-none flex-col gap-0 overflow-hidden border-0 p-0 font-[family-name:var(--font-geist-sans)] text-white sm:h-[min(40rem,calc(100dvh-2rem))] sm:max-w-md sm:rounded-3xl [&>button:last-child]:right-3 [&>button:last-child]:top-3 [&>button:last-child]:grid [&>button:last-child]:size-11 [&>button:last-child]:place-items-center',
          styles.party,
        )}
      >
        <Confetti />
        <div className="relative flex min-h-0 flex-1 flex-col items-center overflow-y-auto overflow-x-hidden px-5 pt-14 text-center">
          <GoalJoinedScene
            person={person}
            me={me}
            className="mt-auto w-[min(24rem,100%,60dvh)] shrink-0"
          />
          <div className={cn('mb-auto mt-8 w-full', styles.text)}>
            <DialogTitle className="text-balance break-words text-3xl font-black leading-tight">
              {t(me ? 'partyMe' : 'partyOther', { person: name, goal })}
            </DialogTitle>
            <DialogDescription className="mt-3 text-balance text-base text-violet-100">
              {t(me ? 'partyMeText' : 'partyOtherText', {
                person: name,
              })}
            </DialogDescription>
          </div>
        </div>
        <div className="relative p-4 sm:p-5">
          <Link href="/cofrinho" onClick={onClose} className={button}>
            {t('partyOpen')}
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Abre a comemoração quando a pessoa chega pelo aviso "entrou no cofrinho". */
export function GoalJoinedNotice() {
  const id = useSearchParams().get('entrou')
  const client = useQueryClient()
  const [join, setJoin] = useState<GoalJoin | null>(null)

  useEffect(() => {
    if (!id) return
    let active = true
    GetGoalJoin(id)
      .catch(() => null)
      .then((found) => {
        if (!active) return
        if (found) setJoin(found)
        // recarregar a página não repete a comemoração
        dropParam(client, 'entrou', id)
        void client.invalidateQueries({ queryKey: ['savings-goals'] })
      })
    return () => {
      active = false
    }
  }, [id, client])

  return join && <GoalJoinedParty join={join} onClose={() => setJoin(null)} />
}
