'use client'

import CreateTransactionDialog from '@/app/(dashboard)/_components/create-transaction-dialog'
import CreateCategoryDialog from '@/app/(dashboard)/_components/create-category-dialog'

export type QuickAction =
  | 'income'
  | 'expanse'
  | 'income-category'
  | 'expanse-category'

export default function QuickActionDialogs({
  action,
  onClose,
}: {
  action: QuickAction
  onClose: () => void
}) {
  if (action === 'income' || action === 'expanse') {
    return (
      <CreateTransactionDialog
        key={action}
        type={action}
        open
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
      />
    )
  }
  const type = action === 'income-category' ? 'income' : 'expanse'
  return (
    <CreateCategoryDialog
      key={action}
      type={type}
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      onSuccessCallback={() => {}}
    />
  )
}
