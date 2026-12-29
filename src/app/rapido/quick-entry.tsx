'use client'

import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, Loader2, Star, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { toast } from 'sonner'

import CategoryPicker from '@/app/(dashboard)/_components/category-picker'
import { CentsInput } from '@/components/cents-input'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useCategoryName } from '@/hooks/use-category-name'
import { needsMain, startingAccount, type QuickType } from '@/lib/quick-link'
import { formatMoney, localToday } from '@/lib/reminders'
import { playUiSound } from '@/lib/ui-sounds'
import { cn } from '@/lib/utils'

import { SaveQuickEntry, type QuickInput } from './actions'

type Account = {
  id: string
  name: string
  color: string
  currency: string
  isDefault: boolean
}
type Category = { id: string; name: string; icon: string }

const chip =
  'flex min-h-11 max-w-full items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/** Valor, nome, categoria e banco: o resto se ajusta depois em Transações. */
export function QuickEntry({
  startType,
  currency,
  accounts: initialAccounts,
  categories,
}: {
  startType: QuickType
  currency: string
  accounts: Account[]
  categories: Record<QuickType, Category[]>
}) {
  const t = useTranslations('QuickEntry')
  const categoryName = useCategoryName()
  const queryClient = useQueryClient()
  const [accounts, setAccounts] = useState(initialAccounts)
  const [type, setType] = useState(startType)
  const [cents, setCents] = useState(0)
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [accountId, setAccountId] = useState(() =>
    startingAccount(initialAccounts),
  )
  const [makeMain, setMakeMain] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)

  const account = accounts.find(({ id }) => id === accountId)
  const choosing = needsMain(accounts)
  const code = account?.currency ?? currency
  const ready = cents > 0 && name.trim() !== '' && (!accounts.length || account)

  // dois toques seguidos chegam antes de o botão ser desligado
  const sending = useRef(false)
  const save = useMutation({
    mutationFn: (input: QuickInput) => SaveQuickEntry(input),
    onSuccess: (_, input) => {
      playUiSound(input.type === 'income' ? 'money-in' : 'money-out')
      if (input.makeMain)
        setAccounts(
          accounts.map((each) => ({
            ...each,
            isDefault: each.id === input.accountId,
          })),
        )
      void queryClient.invalidateQueries()
      setSaved(`${input.name} · ${formatMoney(input.cents / 100, code)}`)
    },
    onError: () => toast.error(t('failed')),
    onSettled: () => {
      sending.current = false
    },
  })
  const again = () => {
    setCents(0)
    setName('')
    setCategory('')
    setMakeMain(false)
    setAccountId(startingAccount(accounts))
    setSaved(null)
  }

  if (saved)
    return (
      <Screen>
        <div
          role="status"
          className="my-auto flex flex-col items-center gap-3 py-10 text-center"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/monny/meta/come.webp"
            alt=""
            width={611}
            height={944}
            className="h-56 w-auto"
          />
          <h1 className="text-2xl font-bold">{t('saved')}</h1>
          <p className="max-w-full break-words text-muted-foreground">
            {saved}
            {account && ` · ${account.name}`}
          </p>
        </div>
        <div className="grid gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button className="min-h-14 text-base" onClick={again}>
            {t('again')}
          </Button>
          <Button variant="outline" className="min-h-14 text-base" asChild>
            <Link href="/transactions">{t('seeAll')}</Link>
          </Button>
        </div>
      </Screen>
    )

  return (
    <Screen>
      <header className="flex items-center gap-3">
        <h1 className="sr-only">{t('title')}</h1>
        <div
          role="group"
          aria-label={t('kind')}
          className="grid flex-1 grid-cols-2 gap-1 rounded-xl bg-muted p-1"
        >
          {(['expanse', 'income'] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={type === value}
              onClick={() => {
                setType(value)
                // cada tipo tem as próprias categorias
                if (value !== type) setCategory('')
              }}
              className={cn(
                'min-h-11 rounded-lg font-semibold text-muted-foreground transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                type === value &&
                  (value === 'income'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-rose-600 text-white'),
              )}
            >
              {t(value)}
            </button>
          ))}
        </div>
        <Button variant="ghost" size="icon" className="size-11" asChild>
          <Link href="/" aria-label={t('close')}>
            <X aria-hidden className="size-5" />
          </Link>
        </Button>
      </header>

      <form
        className="flex flex-1 flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault()
          if (!ready || sending.current) return
          sending.current = true
          save.mutate({
            type,
            cents,
            name: name.trim(),
            category: category || undefined,
            accountId,
            makeMain: Boolean(account) && (choosing || makeMain),
            day: localToday(),
          })
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="quick-amount">{t('amount')}</Label>
          <CentsInput
            id="quick-amount"
            autoFocus
            cents={cents}
            currency={code}
            onCents={setCents}
            className="h-20 rounded-2xl text-center text-4xl font-bold tabular-nums md:text-4xl"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="quick-name">{t('name')}</Label>
          <Input
            id="quick-name"
            value={name}
            maxLength={120}
            autoComplete="off"
            enterKeyHint="done"
            placeholder={t(
              type === 'income' ? 'incomePlaceholder' : 'expansePlaceholder',
            )}
            className="h-14 rounded-2xl px-4 text-lg md:text-lg"
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <fieldset className="min-w-0 space-y-3">
          <legend className="mb-2 text-sm font-medium">{t('category')}</legend>
          {categories[type].length > 0 && (
            <div className="flex flex-wrap gap-2">
              {categories[type].map((item) => {
                const chosen = category === item.name
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => setCategory(chosen ? '' : item.name)}
                    className={cn(
                      chip,
                      chosen && 'border-primary bg-primary/15',
                    )}
                  >
                    <span aria-hidden>{item.icon}</span>
                    <span className="truncate">{categoryName(item.name)}</span>
                  </button>
                )
              })}
            </div>
          )}
          <div className="[&>button]:min-h-11 [&>button]:rounded-xl">
            <CategoryPicker
              key={type}
              type={type}
              value={category}
              onChange={setCategory}
            />
          </div>
        </fieldset>

        {accounts.length > 0 && (
          <fieldset className="min-w-0 space-y-3">
            <legend className="mb-2 text-sm font-medium">
              {t(choosing && accounts.length > 1 ? 'chooseMain' : 'account')}
            </legend>
            <div className="flex flex-wrap gap-2">
              {accounts.map((item) => {
                const chosen = accountId === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => {
                      setAccountId(item.id)
                      setMakeMain(false)
                    }}
                    className={cn(
                      chip,
                      chosen && 'border-primary bg-primary/15',
                    )}
                  >
                    <span
                      aria-hidden
                      className="size-3 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate">{item.name}</span>
                    {item.isDefault && (
                      <>
                        <Star
                          aria-hidden
                          className="size-4 shrink-0 fill-amber-400 text-amber-400"
                        />
                        <span className="sr-only">{t('main')}</span>
                      </>
                    )}
                  </button>
                )
              })}
            </div>
            {choosing && accounts.length > 1 ? (
              <p className="text-sm text-muted-foreground">{t('mainHint')}</p>
            ) : (
              account &&
              !account.isDefault &&
              !choosing && (
                <label className="flex min-h-11 items-center gap-3 text-sm">
                  <Checkbox
                    checked={makeMain}
                    onCheckedChange={(value) => setMakeMain(value === true)}
                  />
                  {t('makeMain')}
                </label>
              )
            )}
          </fieldset>
        )}

        <div className="sticky bottom-0 mt-auto bg-background pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
          <Button
            type="submit"
            className="min-h-14 w-full gap-2 rounded-2xl text-lg"
            disabled={!ready || save.isPending}
          >
            {save.isPending ? (
              <Loader2 aria-hidden className="size-5 animate-spin" />
            ) : (
              <Check aria-hidden className="size-5" />
            )}
            {t('save')}
          </Button>
        </div>
      </form>
    </Screen>
  )
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      {children}
    </div>
  )
}
