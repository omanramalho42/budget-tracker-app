'use client'

import { useState } from 'react'
import { LogOut, UserPlus, UserX } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { InviteDialog } from '@/components/social/invite-dialog'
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
import { useSocialAction } from '@/hooks/use-social'
import { GetFormatterForCurrency } from '@/lib/helpers'

import type { SavingsGoalWithSummary } from '../../_actions/savings'
import { LeaveGoal } from '../../_actions/social'

/** Quem guarda neste objetivo, quanto cada um guardou e o convite. */
export function GoalPeople({ goal }: { goal: SavingsGoalWithSummary }) {
  const t = useTranslations('Social')
  const { people, isOwner, archived } = goal
  const shared = people.length > 1
  const formatter = GetFormatterForCurrency(goal.currency)
  // sem `id`, a própria pessoa sai
  const [leaving, setLeaving] = useState<{ id?: string; name: string } | null>(
    null,
  )
  const leave = useSocialAction(
    (id: string | undefined) => LeaveGoal(goal.id, id),
    (_, id) => toast.success(t(id ? 'memberRemoved' : 'youLeft')),
  )
  const invite = isOwner && !archived && (
    <InviteDialog
      goal={goal}
      trigger={
        <Button
          variant={shared ? 'ghost' : 'outline'}
          className={shared ? 'min-h-11 gap-2 px-3' : 'min-h-11 w-full gap-2'}
        >
          <UserPlus aria-hidden className="size-4" />
          {t(shared ? 'invite' : 'saveTogether')}
        </Button>
      }
    />
  )
  if (!shared) return invite || null
  return (
    <div className="space-y-2 rounded-xl border p-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-medium">
          {t('peopleCount', { count: people.length })}
        </h4>
        {invite}
      </div>
      <ul className="space-y-1">
        {people.map((person, index) => (
          <li
            key={person.id}
            className="flex min-h-11 items-center gap-2 text-sm"
          >
            <PersonAvatar {...person} className="size-8" />
            <span className="min-w-0 flex-1 truncate">{person.name}</span>
            <span className="font-medium tabular-nums">
              {formatter.format(person.saved)}
            </span>
            {isOwner && index > 0 && (
              <Button
                variant="ghost"
                size="icon"
                className="size-11 text-muted-foreground"
                aria-label={t('removeMember', { name: person.name })}
                disabled={leave.isPending}
                onClick={() => setLeaving(person)}
              >
                <UserX aria-hidden className="size-4" />
              </Button>
            )}
          </li>
        ))}
      </ul>
      <Button
        variant="ghost"
        className="min-h-11 gap-2 px-2 text-muted-foreground"
        disabled={leave.isPending}
        onClick={() => setLeaving({ name: '' })}
      >
        <LogOut aria-hidden className="size-4" /> {t('leaveGoal')}
      </Button>
      <AlertDialog
        open={leaving !== null}
        onOpenChange={(open) => !open && setLeaving(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {leaving?.id
                ? t('removeMemberTitle', { name: leaving.name })
                : t('leaveTitle', { goal: goal.name })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t(leaving?.id ? 'removeMemberText' : 'leaveText')}
              {!leaving?.id &&
                isOwner &&
                ` ${t('leaveOwnerText', { name: people[1].name })}`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => leaving && leave.mutate(leaving.id)}
            >
              {t(leaving?.id ? 'remove' : 'leave')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
