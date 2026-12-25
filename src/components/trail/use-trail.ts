'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { GetReminderAccess } from '@/app/(dashboard)/_actions/reminders'
import { SaveTrailChoice } from '@/app/(dashboard)/_actions/trail'
import { useAchievements } from '@/components/achievements/use-achievements'
import { remindersKey } from '@/lib/reminders'
import { buildTrail, type TrailChoice } from '@/lib/trail'

/** A trilha da pessoa, montada com as conquistas e o que o plano dela inclui. */
export function useTrail() {
  const achievements = useAchievements()
  const { data } = achievements
  const access = useQuery({
    queryKey: [...remindersKey, 'access'],
    queryFn: () => GetReminderAccess(),
  })
  const known = access.data
  return {
    trail: data && known
      ? buildTrail({
          unlocked: data.achievements
            .filter(({ unlocked }) => unlocked)
            .map(({ key }) => key),
          skipped: data.trail.skipped,
          deluxe: known.allowed,
          calls: known.channels.call,
        })
      : null,
    choices: data?.trail,
    isError: achievements.isError || access.isError,
    refetch: () => Promise.all([achievements.refetch(), access.refetch()]),
  }
}

/** Ao salvar, as conquistas são lidas de novo, como em toda gravação do app. */
export function useTrailChoice() {
  const t = useTranslations('Trail')
  return useMutation({
    mutationFn: (choice: TrailChoice) => SaveTrailChoice(choice),
    onError: () => toast.error(t('failed')),
  })
}
