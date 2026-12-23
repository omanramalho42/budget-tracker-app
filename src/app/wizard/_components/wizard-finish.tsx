'use client'

import Link from 'next/link'
import { useAccounts } from '@/app/(dashboard)/_components/account-picker'
import { Button } from '@/components/ui/button'

export function WizardFinish() {
  const { data, isFetching } = useAccounts()
  const ready = Array.isArray(data) && data.length > 0
  return ready ? (
    <Button className="w-full" asChild><Link href="/">Abrir meu painel</Link></Button>
  ) : (
    <Button className="w-full" disabled>
      {isFetching ? 'Verificando conta…' : 'Cadastre uma conta ou cartão para continuar'}
    </Button>
  )
}
