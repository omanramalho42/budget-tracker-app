import { useTranslations } from 'next-intl'
import React from 'react'

import { useMutation, useQueryClient } from '@tanstack/react-query'

import { toast } from 'sonner'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog'
import { DeleteTransactions } from '../_actions/delete-transaction'

interface DeleteTransactionDialogProps {
  open: boolean
  setOpen: (open: boolean) => void
  transactionIds: string[]
  onDeleted?: () => void
}

function DeleteTransactionDialog({
  open,
  setOpen,
  transactionIds,
  onDeleted,
}: DeleteTransactionDialogProps) {
  const t = useTranslations('DeleteTransactionDialog')
  const queryClient = useQueryClient()

  const count = transactionIds.length
  const label = count === 1 ? t('n1Transaction') : t('transactionCount', { count })
  const deleteMutation = useMutation({
    mutationFn: (ids: string[]) => DeleteTransactions(ids),
    onSuccess: async (removed) => {
      await Promise.all(
        ['transactions', 'accounts', 'overview'].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      )
      toast.success(
        removed === 1
          ? t('transactionDeleted')
          : t('transactionsDeleted', { removed }),
      )
      onDeleted?.()
      setOpen(false)
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: ['transactions'] })
      toast.error(
        t('couldntDeleteTheSelectionCheckThe'),
      )
    },
  })
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!deleteMutation.isPending) setOpen(next)
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('deleteTitle', { label })}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('thisIsPermanent')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteMutation.isPending}>
            {t('cancel')}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={count === 0 || deleteMutation.isPending}
            onClick={(event) => {
              event.preventDefault()
              deleteMutation.mutate(transactionIds)
            }}
          >
            {deleteMutation.isPending ? t('deleting') : t('delete')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default DeleteTransactionDialog
