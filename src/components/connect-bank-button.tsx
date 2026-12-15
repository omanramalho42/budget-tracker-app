// app/(dashboard)/_components/connect-bank-button.tsx
'use client'

import { useState } from 'react'
import { PluggyConnect } from 'react-pluggy-connect'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

export default function ConnectBankButton() {
  const [token, setToken] = useState<string | null>(null)
  const router = useRouter()

  async function open() {
    const res = await fetch('/api/pluggy/connect-token', { method: 'POST' })
    const { accessToken } = await res.json()
    setToken(accessToken)
  }

  return (
    <>
      <Button disabled variant="outline" onClick={open} className="w-full lg:w-auto">
        Conectar banco 🏦
      </Button>

      {token && (
        <PluggyConnect
          connectToken={token}
          includeSandbox={process.env.NODE_ENV !== 'production'}
          onSuccess={async ({ item }) => {
            setToken(null)
            const res = await fetch('/api/pluggy/items', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ itemId: item.id }),
            })
            const { imported } = await res.json()
            toast.success(`${imported} transações importadas`)
            router.refresh()
          }}
          onError={() => setToken(null)}
          onClose={() => setToken(null)}
        />
      )}
    </>
  )
}