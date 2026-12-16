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
  const toastId = `delete-account-${account.id}`
  const queryClient = useQueryClient()

  const deleteMutation = useMutation({
    mutationFn: (values: { id: string }) => DeleteBankAccount(values),
    onSuccess: async () => {
      toast.success('Cartão removido com sucesso', { id: toastId })

      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      await queryClient.invalidateQueries({ queryKey: ['overview'] })
    },
    onError: () => {
      toast.error('Aconteceu algo de errado', { id: toastId })
    },
  })

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remover o cartão {account.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            As transações desse cartão não serão apagadas: elas ficam sem cartão
            vinculado. Essa ação não poderá ser desfeita.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              toast.loading('Removendo cartão...', { id: toastId })
              deleteMutation.mutate({ id: account.id })
            }}
          >
            Continuar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default DeleteAccountDialog
