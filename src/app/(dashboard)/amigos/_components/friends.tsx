'use client'

import { useMemo, useState } from 'react'
import { UserMinus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { CloseInvite, RemoveFriend } from '@/app/(dashboard)/_actions/social'
import { PersonAvatar } from '@/components/social/person-avatar'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useSocialAction } from '@/hooks/use-social'
import { openBalances } from '@/lib/bill-split'
import { formatMoney } from '@/lib/reminders'
import type { Person, SocialOverview } from '@/lib/social'
import { cn } from '@/lib/utils'

export function Friends({ data }: { data: SocialOverview }) {
  const t = useTranslations('Social')
  const { friends, me, bills, invites } = data
  const [removing, setRemoving] = useState<Person | null>(null)
  const remove = useSocialAction(
    (friend: Person) => RemoveFriend(friend.id),
    (_, { name }) => toast.success(t('friendRemoved', { name })),
  )
  const cancel = useSocialAction((token: string) => CloseInvite(token))
  const balances = useMemo(() => openBalances(bills, me.id), [bills, me.id])
  const sent = invites.filter(({ received }) => !received)
  return (
    <Card
      data-tour="friends-list"
      className="space-y-4 rounded-2xl border-border/70 bg-card/80 p-5"
    >
      <h2 className="font-semibold">
        {t('yourFriends')}
        {friends.length > 0 && (
          <span className="ml-2 text-sm font-normal text-muted-foreground">
            {friends.length}
          </span>
        )}
      </h2>
      {friends.length ? (
        <ul className="divide-y">
          {friends.map((friend) => {
            const open = Array.from(balances.get(friend.id) ?? []).filter(
              ([, cents]) => cents !== 0,
            )
            return (
              <li key={friend.id} className="flex items-center gap-3 py-3">
                <PersonAvatar {...friend} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{friend.name}</p>
                  {open.length ? (
                    open.map(([currency, cents]) => (
                      <p key={currency} className="text-sm">
                        <span
                          className={cn(
                            cents > 0 ? 'text-emerald-500' : 'text-orange-400',
                          )}
                        >
                          {t(cents > 0 ? 'owesYou' : 'youOwe', {
                            amount: formatMoney(
                              Math.abs(cents) / 100,
                              currency,
                            ),
                          })}
                        </span>
                      </p>
                    ))
                  ) : (
                    <p className="truncate text-sm text-muted-foreground">
                      {friend.username ? `@${friend.username}` : t('settledUp')}
                    </p>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11 text-muted-foreground"
                  aria-label={t('removeFriend', { name: friend.name })}
                  onClick={() => setRemoving(friend)}
                >
                  <UserMinus aria-hidden className="size-4" />
                </Button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t('noFriends')}</p>
      )}
      {sent.length > 0 && (
        <div className="space-y-2 border-t pt-4">
          <h3 className="text-sm font-medium text-muted-foreground">
            {t('sentInvites')}
          </h3>
          <ul className="space-y-1">
            {sent.map(({ token, person, goal }) => (
              <li key={token} className="flex items-center gap-3 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  {person.name}
                  {goal && ` · ${goal.icon} ${goal.name}`}
                </span>
                <Button
                  variant="ghost"
                  className="h-11 px-3 text-muted-foreground"
                  disabled={cancel.isPending}
                  onClick={() => cancel.mutate(token)}
                >
                  {t('cancelInvite')}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <AlertDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('removeTitle', { name: removing?.name ?? '' })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t('removeText')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => removing && remove.mutate(removing)}
            >
              {t('remove')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
