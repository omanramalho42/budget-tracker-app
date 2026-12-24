'use client'

import Link from 'next/link'
import { useAccounts } from '@/app/(dashboard)/_components/account-picker'
import { Button } from '@/components/ui/button'
import { useQuery } from '@tanstack/react-query'
import type { UserSettings } from '@prisma/client'

export function WizardFinish() {
  const { data, isFetching } = useAccounts()
  const settings = useQuery<UserSettings | null>({
    queryKey: ['userSettings'],
    queryFn: async () => {
      const response = await fetch('/api/user-settings')
      if (!response.ok) throw new Error('Não foi possível carregar suas preferências.')
      return response.json()
    },
  })
  const hasAccount = Array.isArray(data) && data.length > 0
  const ready = hasAccount && Boolean(settings.data?.currency)
  return ready ? (
    <Button className="min-h-12 w-full rounded-xl" asChild><Link href="/">Abrir meu painel</Link></Button>
  ) : (
    <Button className="min-h-12 w-full rounded-xl" disabled>
      {isFetching || settings.isFetching ? 'Verificando configuração…' : !settings.data?.currency ? 'Escolha sua moeda para continuar' : 'Cadastre uma conta ou cartão para continuar'}
    </Button>
  )
}
