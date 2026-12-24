"use client"

import { useTranslations } from 'next-intl'
import { useState } from "react"
import { useRouter } from "next/navigation"
import axios from "axios"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Loader2, ShieldCheck, Wallet, Receipt, Tag } from "lucide-react"

const SCOPE_LABELS = {
  "expenses:read": {
    label: 'readYourExpenses' as const,
    icon: <Receipt className="h-4 w-4" />,
    description: 'seeTheExpenseHistoryRecordedIn' as const,
  },
  "incomes:read": {
    label: 'readYourIncome' as const,
    icon: <Wallet className="h-4 w-4" />,
    description: 'seeTheIncomeHistoryRecordedIn' as const,
  },
  "categories:read": {
    label: 'readCategories' as const,
    icon: <Tag className="h-4 w-4" />,
    description: 'seeTheExpenseAndIncomeCategories' as const,
  },
  "expenses:write": {
    label: 'createExpenses' as const,
    icon: <Receipt className="h-4 w-4" />,
    description: 'recordNewExpensesOnYourBehalf' as const,
  },
  "incomes:write": {
    label: 'createIncome' as const,
    icon: <Wallet className="h-4 w-4" />,
    description: 'recordNewIncomeOnYourBehalf' as const,
  },
}

interface ConsentFormProps {
  clientName: string
  scopes: string[]
  clientId: string
  redirectUri: string
  state: string
  codeChallenge: string
  userEmail: string
  userExists: boolean
}

export default function ConsentForm({
  clientName,
  scopes,
  clientId,
  redirectUri,
  state,
  codeChallenge,
  userEmail,
  userExists,
}: ConsentFormProps) {
  const t = useTranslations('ConsentForm')
  const router = useRouter()
  const [loading, setLoading] = useState<"approve" | "deny" | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleDecision = async (decision: "approve" | "deny") => {
    setLoading(decision)
    setError(null)

    try {
      const { data } = await axios.post("/api/oauth/consent", {
        clientId,
        redirectUri,
        scopes,
        state,
        codeChallenge,
        decision,
      })

      if (data.redirectTo) {
        window.location.href = data.redirectTo
        return
      }
    } catch (err: any) {
      setError(err?.response?.data?.error ?? t('couldntProcessYourDecision'))
      setLoading(null)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card
        className="w-full max-w-md flex flex-col gap-5 rounded-2xl border border-white/5 bg-card p-6"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">
              <span className="text-primary">{clientName}</span> {t('wantsToConnect')}
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('connectingAs')} <span className="font-medium text-foreground">{userEmail}</span>
            </p>
          </div>
        </div>

        {!userExists && (
          <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2.5 text-xs text-amber-300">
            {t('youDontHaveABudgetTracker')}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium text-muted-foreground">
            {t('thisAppWillBeAbleTo')}
          </p>
          {scopes.map((scope) => {
            const info = SCOPE_LABELS[scope as keyof typeof SCOPE_LABELS]
            if (!info) return null
            return (
              <div
                key={scope}
                className="flex items-start gap-3 rounded-lg border border-white/5 bg-black/20 px-3 py-2.5"
              >
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  {info.icon}
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground">{t(info.label)}</p>
                  <p className="text-[11px] text-muted-foreground">{t(info.description)}</p>
                </div>
              </div>
            )
          })}
        </div>

        {error && (
          <p className="text-center text-xs text-destructive">{error}</p>
        )}

        <div className="flex flex-col gap-2">
          <Button
            type="button"
            className="w-full"
            disabled={loading !== null}
            onClick={() => handleDecision("approve")}
          >
            {loading === "approve" ? <Loader2 className="h-4 w-4 animate-spin" /> : t('authorize')}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={loading !== null}
            onClick={() => handleDecision("deny")}
          >
            {loading === "deny" ? <Loader2 className="h-4 w-4 animate-spin" /> : t('cancel')}
          </Button>
        </div>

        <p className="text-center text-[10px] text-muted-foreground">
          {t('youCanRevokeThisAccessAt')}
        </p>
      </Card>
    </div>
  )
}