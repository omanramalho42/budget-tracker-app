'use client'

import { useTranslations } from 'next-intl'

import { useAccounts } from '@/app/(dashboard)/_components/account-picker'
import { AccountIcon } from '@/components/account-icon'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useSelectedAccount } from '@/hooks/use-selected-account'

const ALL = 'all'

/** Troca a conta que vale em todas as telas. */
export function AccountFilter({ className }: { className?: string }) {
  const t = useTranslations('AccountsOverview')
  const { data } = useAccounts()
  const { accountId, select } = useSelectedAccount()
  const accounts = Array.isArray(data) ? data : []
  if (!accounts.length) return null
  return (
    <Select
      value={accountId ?? ALL}
      onValueChange={(next) => {
        if (next) select(next === ALL ? null : next)
      }}
    >
      <SelectTrigger aria-label={t('filter')} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{t('allCards')}</SelectItem>
        {accounts.map(({ id, name, type, color }) => (
          <SelectItem key={id} value={id}>
            <span className="flex items-center gap-2">
              <AccountIcon
                type={type}
                className="size-4 shrink-0"
                style={{ color }}
              />
              <span className="truncate">{name}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
