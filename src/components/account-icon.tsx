import {
  ChartLine,
  CreditCard,
  Landmark,
  PiggyBank,
  Wallet,
  type LucideProps,
} from 'lucide-react'

import type { BankAccountType } from '@/schema/account'

const ICONS = {
  CREDIT_CARD: CreditCard,
  CHECKING: Landmark,
  SAVINGS: PiggyBank,
  WALLET: Wallet,
  INVESTMENT: ChartLine,
}

export function AccountIcon({
  type,
  ...props
}: LucideProps & { type: BankAccountType }) {
  const Icon = ICONS[type]
  return <Icon aria-hidden {...props} />
}
