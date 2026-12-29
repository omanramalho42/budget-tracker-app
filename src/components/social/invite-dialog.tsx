'use client'

import { useState, type ReactNode } from 'react'
import { Check, UserPlus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { InviteToGoal, RequestFriend } from '@/app/(dashboard)/_actions/social'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useSocial, useSocialAction } from '@/hooks/use-social'
import type { InviteTarget } from '@/schema/social'

import { PeopleSearch } from './people-search'
import { PersonAvatar } from './person-avatar'
import { ShareLink } from './share-link'

type Goal = { id: string; name: string; people: { id: string }[] }

/**
 * Convite de amizade ou para um cofrinho (`goal`): por link, pela busca e, no
 * cofrinho, direto da lista de amigos.
 */
export function InviteDialog({
  goal,
  trigger,
}: {
  goal?: Goal
  trigger: ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[92dvh] w-[95vw] max-w-lg overflow-y-auto">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/monny/passos/${goal ? 'juntos' : 'convidar'}.webp`}
          alt=""
          width={640}
          height={480}
          className="mt-6 aspect-[8/5] h-auto w-full rounded-xl object-cover"
        />
        {open && <InviteContent goal={goal} />}
      </DialogContent>
    </Dialog>
  )
}

function InviteContent({ goal }: { goal?: Goal }) {
  const t = useTranslations('Social')
  const social = useSocial()
  const [sent, setSent] = useState<string[]>([])
  const invite = useSocialAction(
    async (input: { key: string; name: string; target: InviteTarget }) =>
      goal ? InviteToGoal(goal.id, input.target) : RequestFriend(input.target),
    (result, { key, name }) => {
      setSent((current) => [...current, key])
      toast.success(
        t(result === 'friend' ? 'nowFriends' : 'inviteSent', { name }),
      )
    },
  )
  const inGoal = new Set(goal?.people.map(({ id }) => id))
  const button = (
    person: { id: string; name: string; relation?: string },
    target: InviteTarget,
  ) => {
    const inside = inGoal.has(person.id)
    const done =
      inside ||
      sent.includes(person.id) ||
      (!goal && person.relation !== 'none')
    return (
      <Button
        type="button"
        size="sm"
        variant={done ? 'ghost' : 'default'}
        className="min-h-10 shrink-0 gap-1.5"
        disabled={done || invite.isPending}
        aria-label={`${t('invite')}: ${person.name}`}
        onClick={() =>
          invite.mutate({ key: person.id, name: person.name, target })
        }
      >
        {done ? (
          <Check aria-hidden className="size-4" />
        ) : (
          <UserPlus aria-hidden className="size-4" />
        )}
        {t(
          inside
            ? 'participates'
            : !goal && person.relation === 'friend'
              ? 'friend'
              : done
                ? 'invited'
                : 'invite',
        )}
      </Button>
    )
  }
  const friends = goal ? (social.data?.friends ?? []) : []
  return (
    <div className="min-w-0 space-y-6">
      <DialogHeader className="text-left">
        <DialogTitle className="text-balance text-xl">
          {goal ? t('goalInviteTitle', { name: goal.name }) : t('inviteTitle')}
        </DialogTitle>
        <DialogDescription>
          {t(goal ? 'goalInviteText' : 'inviteText')}
        </DialogDescription>
      </DialogHeader>
      {friends.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">{t('yourFriends')}</h3>
          <ul className="max-h-56 divide-y overflow-y-auto rounded-xl border">
            {friends.map((friend) => (
              <li
                key={friend.id}
                className="flex min-h-14 items-center gap-3 px-3 py-2"
              >
                <PersonAvatar {...friend} />
                <p className="min-w-0 flex-1 truncate text-sm font-medium">
                  {friend.name}
                </p>
                {button(friend, { friendId: friend.id })}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">{t('byLink')}</h3>
        <ShareLink
          invite={goal ? { kind: 'goal', goalId: goal.id } : { kind: 'friend' }}
          message={(link) =>
            goal
              ? t('goalLinkMessage', { name: goal.name, link })
              : t('linkMessage', { link })
          }
        />
      </section>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">{t('bySearch')}</h3>
        <PeopleSearch
          action={(person) => button(person, { username: person.username! })}
        />
      </section>
    </div>
  )
}
