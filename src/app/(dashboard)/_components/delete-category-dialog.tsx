import { useTranslations } from 'next-intl'
import React from 'react'

import { Category } from '@prisma/client'

import { useMutation, useQueryClient } from '@tanstack/react-query'

import { toast } from 'sonner'

import { DeleteCategory } from '../_actions/categories'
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

import { TransactionType } from '@/lib/types'
import { DeleteCategorySchemaType } from '@/schema/categories'

interface DeleteCategoryDialogProps {
  category: Category
  trigger: React.ReactNode
}

function DeleteCategoryDialog({
  category,
  trigger,
}: DeleteCategoryDialogProps) {
  const t = useTranslations('DeleteCategoryDialog')
  const categoryIdentifier = `${category.name}-${category.type}`
  const queryClient = useQueryClient()

  const deleteMutation = useMutation({
    mutationFn: async (values: DeleteCategorySchemaType) => {
      return await DeleteCategory(values)
    },
    onSuccess: async () => {
      toast.success(t('categoryDeleted'), {
        id: categoryIdentifier,
      })

      await queryClient.invalidateQueries({
        queryKey: ['categories'],
      })
    },
    onError: () => {
      toast.error(t('somethingWentWrong'), {
        id: categoryIdentifier,
      })
    },
  })
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('areYouAbsolutelySure')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('thisActionCantBeUndoneIt')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              toast.loading(t('deletingCategory'), {
                id: categoryIdentifier,
              })
              deleteMutation.mutate({
                name: category.name,
                type: category.type as TransactionType,
              })
            }}
          >
            {t('continue')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default DeleteCategoryDialog
