'use client'

import { useQuery } from '@tanstack/react-query'

import { GetAssistantCredits } from '@/app/(dashboard)/_actions/assistant-chat'

export const creditsKey = ['monny', 'credits'] as const

export const useCredits = () =>
  useQuery({ queryKey: creditsKey, queryFn: () => GetAssistantCredits() })
