'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import type { UserSettings } from '@prisma/client'
import { Button } from '@/components/ui/button'

export function DiagnosisLink() {
  const { data } = useQuery<UserSettings | null>({
    queryKey: ['userSettings'],
    queryFn: async () => {
      const response = await fetch('/api/user-settings')
      if (!response.ok) return null
      return response.json()
    },
  })
  return data ? (
    <Button asChild variant="outline" className="w-full">
      <Link href="/wizard/diagnostico">Fazer diagnóstico · {data.diagnosisCredits} disponíveis</Link>
    </Button>
  ) : <p className="text-sm text-muted-foreground">Escolha a moeda acima para liberar o diagnóstico.</p>
}
