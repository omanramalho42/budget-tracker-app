'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { AcceptInvite, CloseInvite } from '@/app/(dashboard)/_actions/social'
import { Button } from '@/components/ui/button'
import { useSocial, useSocialAction } from '@/hooks/use-social'

import { GoalJoinedParty, type GoalJoin } from './goal-joined'

/** Convites que chegaram e esperam uma resposta. Sem nenhum, não aparece. */
export function ReceivedInvites({ kind }: { kind?: 'goal' }) {
  const t = useTranslations('Social')
  const { data } = useSocial()
  const [join, setJoin] = useState<GoalJoin | null>(null)
  const accept = useSocialAction(
    ({ token }: { token: string; name: string; goal?: string }) =>
      AcceptInvite(token),
    (accepted, { name, goal }) => {
      if (accepted === 'goal' && goal && data)
        setJoin({ person: data.me, goal, me: true })
      else toast.success(t('nowFriends', { name }))
    },
  )
  const decline = useSocialAction((token: string) => CloseInvite(token))
  const invites = (data?.invites ?? []).filter(
    (invite) => invite.received && (!kind || invite.kind === kind),
  )
  // o convite some da lista ao ser aceito, e a comemoração continua
  const party = join && (
    <GoalJoinedParty join={join} onClose={() => setJoin(null)} />
  )
  if (!invites.length) return party
  return (
    <>
      {party}
      <ul className="grid gap-4 lg:grid-cols-2">
        {invites.map(({ token, kind: about, person, goal }) => (
          <li
            key={token}
            className="flex flex-col overflow-hidden rounded-2xl border border-primary/40 bg-card shadow-sm sm:flex-row"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/monny/passos/${about === 'goal' ? 'juntos' : 'convidar'}.webp`}
              alt=""
              width={640}
              height={480}
              className="h-36 w-full object-cover object-[50%_65%] sm:h-auto sm:w-44"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-4 p-4">
              <div>
                <p className="break-words font-semibold">
                  {goal
                    ? t('receivedGoal', {
                        person: person.name,
                        goal: `${goal.icon} ${goal.name}`,
                      })
                    : t('receivedFriend', { person: person.name })}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t(goal ? 'receivedGoalText' : 'receivedFriendText')}
                </p>
              </div>
              <div className="mt-auto flex gap-2">
                <Button
                  className="min-h-11 flex-1"
                  disabled={accept.isPending || decline.isPending}
                  onClick={() =>
                    accept.mutate({
                      token,
                      name: person.name,
                      goal: goal?.name,
                    })
                  }
                >
                  {t('accept')}
                </Button>
                <Button
                  variant="outline"
                  className="min-h-11"
                  disabled={accept.isPending || decline.isPending}
                  onClick={() => decline.mutate(token)}
                >
                  {t('decline')}
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
