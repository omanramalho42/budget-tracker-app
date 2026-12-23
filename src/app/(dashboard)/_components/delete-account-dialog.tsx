import { useTranslations } from 'next-intl'
import React from 'react'

import { useMutation, useQueryClient } from '@tanstack/react-query'

import { toast } from 'sonner'

import { DeleteBankAccount } from '../_actions/accounts'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog'

interface DeleteAccountDialogProps {
  account: { id: string; name: string }
  trigger: React.ReactNode
}

function DeleteAccountDialog({ account, trigger }: DeleteAccountDialogProps) {
  const t = useTranslations('DeleteAccountDialog')
  const toastId = `delete-account-${account.id}`
  const queryClient = useQueryClient()

  const deleteMutation = useMutation({
    mutationFn: (values: { id: string }) => DeleteBankAccount(values),
    onSuccess: async () => {
      toast.success(t('cardRemoved'), { id: toastId })

      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      await queryClient.invalidateQueries({ queryKey: ['overview'] })
    },
    onError: () => {
      toast.error(t('somethingWentWrong'), { id: toastId })
    },
  })

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('removeCardTitle', { name: account.name })}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('thisCardsTransactionsWontBeDeleted')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              toast.loading(t('removingCard'), { id: toastId })
              deleteMutation.mutate({ id: account.id })
            }}
          >
            {t('continue')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default DeleteAccountDialog
