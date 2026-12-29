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
const QUICK_ICONS = [
  { icon: '🍔', name: 'Alimentação' },
  { icon: '🚗', name: 'Transporte' },
  { icon: '🛒', name: 'Mercado' },
  { icon: '🍿', name: 'Lazer' },
  { icon: '🏥', name: 'Saúde' },
  { icon: '🏠', name: 'Moradia' },
  { icon: '👔', name: 'Vestuário' },
  { icon: '✈️', name: 'Viagem' },
  { icon: '🎓', name: 'Educação' },
  { icon: '🎮', name: 'Jogos' },
  { icon: '💡', name: 'Serviços' },
  { icon: '🎁', name: 'Presentes' },
]
const COLORS = [
  '#f43f5e',
  '#f59e0b',
  '#f97316',
  '#8b5cf6',
  '#3b82f6',
  '#14b8a6',
  '#10b981',
  '#64748b',
]

interface CreateCategoryDialogProps {
  type: TransactionType
  onSuccessCallback: (category: Category) => void
  trigger?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Nome já digitado em outro campo. */
  initialName?: string
}

function CreateCategoryDialog({
  type,
  onSuccessCallback,
  trigger,
  open: controlledOpen,
  onOpenChange,
  initialName,
}: CreateCategoryDialogProps) {
  const t = useTranslations('CreateCategoryDialog')
  const tType = useTranslations('TransactionType')
  const locale = useLocale()
  const [internalOpen, setInternalOpen] = useState<boolean>(false)
  const open = controlledOpen ?? internalOpen
  const setOpen = (next: boolean) => {
    setInternalOpen(next)
    onOpenChange?.(next)
    if (next && initialName?.trim()) form.setValue('name', initialName.trim())
  }
  const [iconSearch, setIconSearch] = useState('')
  const [picking, setPicking] = useState(false)
  const form = useForm<CreateCategoriesSchemaType>({
    resolver: zodResolver(CreateCategoriesSchema),
    defaultValues: {
      type,
      color: COLORS[0],
    },
  })

  const queryClient = useQueryClient()

  const { mutate, isPending } = useMutation({
    mutationFn: async (values: CreateCategoriesSchemaType) => {
      const category = await CreateCategory(values)
      if (!category) throw new Error('Category unavailable')
      return category
    },
    onSuccess: async (data: Category) => {
      form.reset({
        name: '',
        icon: '',
        type,
        color: COLORS[0],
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
    onError: () => {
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
    [mutate, t],
  )

  const theme = useTheme()
  const language = parseLocale(locale)?.language ?? DEFAULT_LANGUAGE

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {controlledOpen === undefined && (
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
      )}
      <DialogContent className="flex max-h-[min(92dvh,900px)] w-[calc(100vw-1rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0 shadow-2xl">
        <DialogHeader className="shrink-0 border-b px-6 py-5 text-left">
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
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <Form {...form}>
            <form
              id="create-category-form"
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-6"
            >
              <FormField
                control={form.control}
                name={'name'}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('name')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t('category')}
                        type="text"
                        {...field}
                      />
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
                      <div className="space-y-3 rounded-xl border p-3">
                        <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
                          {/* em uma janela própria: preso ao botão, o
                              seletor não cabe na tela do celular */}
                          <Dialog open={picking} onOpenChange={setPicking}>
                            <DialogTrigger asChild>
                              <Button
                                type="button"
                                variant="outline"
                                className="min-h-28 w-full"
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
                            </DialogTrigger>
                            <DialogContent
                              aria-describedby={undefined}
                              className="flex h-[min(85dvh,30rem)] w-[calc(100vw-1rem)] max-w-md flex-col gap-3 overflow-hidden rounded-2xl p-3"
                            >
                              <DialogHeader className="shrink-0 px-1 pt-1 text-left">
                                <DialogTitle className="pr-8 text-base">
                                  {t('chooseIcon')}
                                </DialogTitle>
                              </DialogHeader>
                              <div
                                className="min-h-0 flex-1 [&>div]:h-full [&_em-emoji-picker]:h-full [&_em-emoji-picker]:max-h-none [&_em-emoji-picker]:min-h-0 [&_em-emoji-picker]:w-full"
                                // a trava de rolagem da janela não enxerga a
                                // lista de dentro do seletor e a bloquearia
                                onTouchMove={(event) => event.stopPropagation()}
                                onWheel={(event) => event.stopPropagation()}
                              >
                                <Picker
                                  data={data}
                                  // o seletor só lê o idioma ao ser montado
                                  key={language}
                                  locale={language}
                                  i18n={EMOJI_TEXTS[language]}
                                  theme={theme.resolvedTheme}
                                  // cabe quantos emojis a largura permitir
                                  dynamicWidth
                                  navPosition="bottom"
                                  previewPosition="none"
                                  searchPosition="sticky"
                                  skinTonePosition="search"
                                  onEmojiSelect={(emoji: {
                                    native: string
                                  }) => {
                                    field.onChange(emoji.native)
                                    setPicking(false)
                                  }}
                                />
                              </div>
                            </DialogContent>
                          </Dialog>
                          <div className="space-y-3">
                            <Input
                              value={iconSearch}
                              onChange={(event) =>
                                setIconSearch(event.target.value)
                              }
                              placeholder={t('iconSearch')}
                              aria-label={t('iconSearch')}
                            />
                            <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
                              {QUICK_ICONS.filter((option) =>
                                option.name
                                  .toLocaleLowerCase()
                                  .includes(iconSearch.toLocaleLowerCase()),
                              ).map((option) => (
                                <button
                                  key={option.name}
                                  type="button"
                                  aria-label={option.name}
                                  aria-pressed={field.value === option.icon}
                                  onClick={() => field.onChange(option.icon)}
                                  className={cn(
                                    'flex min-h-14 flex-col items-center justify-center rounded-lg border px-1 text-xs hover:bg-accent',
                                    field.value === option.icon &&
                                      'border-orange-500 bg-orange-500/10',
                                  )}
                                >
                                  <span className="text-xl">{option.icon}</span>
                                  {option.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </FormControl>

                    <FormDescription>
                      {t('thisIconRepresentsYourCategory')}
                    </FormDescription>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="color"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('identificationColor')}</FormLabel>
                    <div className="flex flex-wrap gap-2">
                      {COLORS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          aria-label={color}
                          aria-pressed={field.value === color}
                          onClick={() => field.onChange(color)}
                          className="flex size-9 items-center justify-center rounded-lg border-2 border-transparent text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                          style={{ backgroundColor: color }}
                        >
                          {field.value === color ? '✓' : ''}
                        </button>
                      ))}
                    </div>
                  </FormItem>
                )}
              />
              <p className="inline-flex rounded-lg border border-dashed px-3 py-2 text-sm">
                {t('preview')}:{' '}
                <span
                  className="ml-2 font-semibold"
                  style={{ color: form.watch('color') }}
                >
                  {form.watch('icon') || '🏷️'}{' '}
                  {form.watch('name') || t('category')}
                </span>
              </p>
            </form>
          </Form>
        </div>
        <DialogFooter className="shrink-0 gap-2 border-t bg-card px-6 py-4">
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
            form="create-category-form"
            onClick={form.handleSubmit(onSubmit)}
            className="bg-orange-500 text-white hover:bg-orange-600"
          >
            {!isPending ? t('create') : <Loader2 className="animate-spin" />}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default CreateCategoryDialog
