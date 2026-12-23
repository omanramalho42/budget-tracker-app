'use client'

import { useLocale, useTranslations } from 'next-intl'
import React, { useCallback, useState } from 'react'

import data from '@emoji-mart/data'
// textos do seletor (busca, categorias, tons de pele)
import emojiEn from '@emoji-mart/data/i18n/en.json'
import emojiEs from '@emoji-mart/data/i18n/es.json'
import emojiPt from '@emoji-mart/data/i18n/pt.json'
import Picker from '@emoji-mart/react'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import {
  CreateCategoriesSchema,
  CreateCategoriesSchemaType,
} from '@/schema/categories'

import { TransactionType } from '@/lib/types'
import { cn } from '@/lib/utils'

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'

import { CircleOff, Loader2, PlusSquare } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { parseLocale, DEFAULT_LANGUAGE } from '@/i18n/config'
import { CreateCategory } from '../_actions/categories'
import { Category } from '@prisma/client'
import { useTheme } from 'next-themes'

const EMOJI_TEXTS = { pt: emojiPt, en: emojiEn, es: emojiEs }

interface CreateCategoryDialogProps {
  type: TransactionType
  onSuccessCallback: (category: Category) => void
  trigger?: React.ReactNode
}

function CreateCategoryDialog({
  type,
  onSuccessCallback,
  trigger,
}: CreateCategoryDialogProps) {
  const t = useTranslations('CreateCategoryDialog')
  const tType = useTranslations('TransactionType')
  const locale = useLocale()
  const [open, setOpen] = useState<boolean>(false)
  const form = useForm<CreateCategoriesSchemaType>({
    resolver: zodResolver(CreateCategoriesSchema),
    defaultValues: {
      type,
    },
  })

  const queryClient = useQueryClient()

  const { mutate, isPending } = useMutation({
    // @ts-ignore
    mutationFn: async (values: CreateCategoriesSchemaType) => {
      return await CreateCategory(values)
    },
    onSuccess: async (data: Category) => {
      form.reset({
        name: '',
        icon: '',
        type,
      })

      toast.success(t('categoryCreated', { name: data.name }), {
        id: 'create-category',
      })

      onSuccessCallback(data)

      await queryClient.invalidateQueries({
        queryKey: ['categories'],
      })

      setOpen(false)
    },
    onError: (error) => {
      toast.error(t('somethingWentWrong'), {
        id: 'create-category',
      })
    },
  })

  const onSubmit = useCallback(
    (values: CreateCategoriesSchemaType) => {
      toast.loading(t('creatingCategory'), {
        id: 'create-category',
      })
      mutate(values)
    },
    [mutate],
  )

  const theme = useTheme()
  const language = parseLocale(locale)?.language ?? DEFAULT_LANGUAGE

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button
            variant={'ghost'}
            role="combobox"
            aria-expanded={open}
            className="flex border-separate items-center justify-start rounded-none border-b px-3 py-3 text-muted-foreground"
          >
            <PlusSquare className="mr-2 h-4 w-4" />
            {t('createNew')}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] w-[95vw] max-w-lg overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {t('createCategoryFor')}{' '}
            <span
              className={cn(
                'm-1',
                type === 'income' ? 'text-emerald-500' : 'text-rose-500',
              )}
            >
              {tType(type)}
            </span>
          </DialogTitle>
          <DialogDescription>
            {t('categoriesGroupYourTransactions')}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            <FormField
              control={form.control}
              name={'name'}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('name')}</FormLabel>
                  <FormControl>
                    <Input placeholder={t('category')} type="text" {...field} />
                  </FormControl>
                  <FormDescription>
                    {t('thisIsHowYourCategoryWill')}
                  </FormDescription>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="icon"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('icon')}</FormLabel>
                  <FormControl>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="min-h-[72px] w-full sm:min-h-[100px]"
                        >
                          {field.value ? (
                            <div className="flex flex-col items-center justify-center gap-1">
                              <span className="text-3xl" role="img">
                                {field.value}
                              </span>
                              <p className="text-xs text-muted-foreground">
                                {t('tapToChange')}
                              </p>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center gap-1">
                              <CircleOff className="h-8 w-8 text-muted-foreground" />
                              <p className="text-xs text-muted-foreground">
                                {t('tapToSelect')}
                              </p>
                            </div>
                          )}
                        </Button>
                      </PopoverTrigger>

                      <PopoverContent
                        side="bottom"
                        align="center"
                        className="max-h-[80vh] w-[95vw] max-w-sm overflow-hidden p-0 sm:w-[420px]"
                      >
                        <div className="max-h-[70vh] overflow-y-auto">
                          <Picker
                            data={data}
                            // o seletor só lê o idioma ao ser montado
                            key={language}
                            locale={language}
                            i18n={EMOJI_TEXTS[language]}
                            theme={theme.resolvedTheme}
                            navPosition="bottom"
                            previewPosition="top"
                            searchPosition="sticky"
                            skinTonePosition="preview"
                            onEmojiSelect={(emoji: { native: string }) => {
                              field.onChange(emoji.native)
                            }}
                          />
                        </div>
                      </PopoverContent>
                    </Popover>
                  </FormControl>

                  <FormDescription>
                    {t('thisIconRepresentsYourCategory')}
                  </FormDescription>
                </FormItem>
              )}
            />
          </form>
        </Form>
        <DialogFooter className="gap-2 sm:gap-0">
          <DialogClose asChild>
            <Button
              type="button"
              variant={'secondary'}
              onClick={() => {
                form.reset()
              }}
            >
              {t('cancel')}
            </Button>
          </DialogClose>
          <Button
            type="button"
            disabled={isPending}
            onClick={form.handleSubmit(onSubmit)}
          >
            {!isPending ? t('create') : <Loader2 className="animate-spin" />}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default CreateCategoryDialog
