'use client'

import type { QueryClient } from '@tanstack/react-query'

import { GetConversation } from '@/app/(dashboard)/_actions/assistant-chat'

import { achievementsKey } from '@/components/achievements/use-achievements'

import { creditsKey } from './use-credits'

export const historyKey = ['monny', 'conversations'] as const
export const conversationKey = (id?: string) =>
  ['monny', 'conversation', id] as const

/** Busca de novo o que muda quando uma conversa com o Monny avança. */
export async function refreshConversation(client: QueryClient, id?: string) {
  // sem esperar: a próxima mensagem não depende das conquistas
  void client.invalidateQueries({ queryKey: achievementsKey })
  await Promise.all([
    client.invalidateQueries({ queryKey: creditsKey }),
    client.invalidateQueries({ queryKey: historyKey }),
    // buscada mesmo se a tela ainda não a mostrou
    id &&
      client.fetchQuery({
        queryKey: conversationKey(id),
        queryFn: () => GetConversation(id),
        staleTime: 0,
      }),
  ]).catch(() => {})
}
