'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { useUser } from '@clerk/nextjs'

import { useAccounts } from '@/app/(dashboard)/_components/account-picker'

const keyOf = (userId: string) => `@selected-account:${userId}`
/** Vale nesta visita quando o navegador não deixa guardar. */
const memory = new Map<string, string | null>()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  // outra aba trocou a conta
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

function read(userId: string | undefined) {
  if (!userId) return null
  if (memory.has(userId)) return memory.get(userId) ?? null
  try {
    return localStorage.getItem(keyOf(userId))
  } catch {
    return null
  }
}

/**
 * A conta escolhida vale para todas as telas e continua valendo ao voltar, até
 * a pessoa trocar. `null` são todas as contas.
 */
export function useSelectedAccount() {
  const userId = useUser().user?.id
  const { data } = useAccounts()
  const accounts = Array.isArray(data) ? data : null
  const stored = useSyncExternalStore(
    subscribe,
    () => read(userId),
    () => null,
  )
  const account = accounts?.find(({ id }) => id === stored) ?? null
  const select = useCallback(
    (id: string | null) => {
      if (!userId) return
      try {
        if (id) localStorage.setItem(keyOf(userId), id)
        else localStorage.removeItem(keyOf(userId))
        memory.delete(userId)
      } catch {
        memory.set(userId, id)
      }
      listeners.forEach((listener) => listener())
    },
    [userId],
  )
  return {
    // uma conta removida não pode deixar as telas vazias
    accountId: accounts ? (account?.id ?? null) : stored,
    account,
    select,
  }
}
