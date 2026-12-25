'use client'

import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useFormatter, type DateTimeFormatOptions } from 'next-intl'

import { fromDay, type Day } from '@/lib/achievements'
import type { AchievementsData } from '@/lib/achievements-data'

export const achievementsKey = ['achievements'] as const

export const fetchJson = async <T>(url: string): Promise<T> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return response.json()
}

export const useAchievements = () =>
  useQuery({
    queryKey: [...achievementsKey, 'summary'],
    queryFn: () => fetchJson<AchievementsData>('/api/achievements'),
    staleTime: 60_000,
  })

/** Qualquer coisa gravada no app pode mexer na sequência ou nas conquistas. */
export function useAchievementsSync() {
  const client = useQueryClient()
  useEffect(
    () =>
      client.getMutationCache().subscribe((event) => {
        if (event.type === 'updated' && event.action.type === 'success')
          client.invalidateQueries({ queryKey: achievementsKey })
      }),
    [client],
  )
}

/** Datas do calendário já vêm no fuso da pessoa: aqui não mudam de dia. */
export function useDayFormat() {
  const format = useFormatter()
  return (day: Day, options: DateTimeFormatOptions) =>
    format.dateTime(fromDay(day), { ...options, timeZone: 'UTC' })
}
