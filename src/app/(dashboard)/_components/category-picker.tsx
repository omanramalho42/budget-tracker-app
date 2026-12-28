'use client'

import { useTranslations } from 'next-intl'
import React, { useCallback, useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { Category } from '@prisma/client'

import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandEmpty,
} from '@/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'

import CreateCategoryDialog from './create-category-dialog'

import { TransactionType } from '@/lib/types'
import { Check, ChevronsUpDown, Loader2 } from 'lucide-react'
import { UNCATEGORIZED } from '@/lib/constants'
import { useCategoryName } from '@/hooks/use-category-name'
import { cn } from '@/lib/utils'

interface CategoryPickerProps {
  type: TransactionType
  onChange: (value: string) => void
  /** Nome da categoria, quando quem usa também pode trocá-la. */
  value?: string
  /** Categoria que ainda não existe e será criada ao salvar. */
  newCategory?: { name: string; icon: string } | null
  loading?: boolean
  /** Para o rótulo do campo. */
  id?: string
}

export default function CategoryPicker({
  type,
  onChange,
  value: controlled,
  newCategory,
  loading = false,
  id,
}: CategoryPickerProps) {
  const t = useTranslations('CategoryPicker')
  const [open, setOpen] = useState<boolean>(false)
  const [inner, setInner] = useState('')
  const [search, setSearch] = useState('')
  const value = controlled ?? inner

  const setValue = useCallback(
    (next: string) => {
      setInner(next)
      onChange(next)
    },
    [onChange],
  )

  const categoriesQuery = useQuery({
    queryKey: ['categories', type],
    queryFn: () =>
      fetch(`/api/categories?type=${type}`).then((res) => res.json()),
  })

  const selectedCategory = categoriesQuery.data?.find(
    (category: Category) => category.name === value,
  )

  const onSuccessCallback = useCallback(
    (category: Category) => {
      setValue(category.name)
      setOpen((prev) => !prev)
    },
    [setValue, setOpen],
  )

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          variant={'outline'}
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
        >
          {selectedCategory ? (
            <CategoryRow category={selectedCategory} />
          ) : value && newCategory?.name === value ? (
            <span className="truncate">
              {t('newCategoryOption', { icon: newCategory.icon, name: newCategory.name })}
            </span>
          ) : (
            t('selectACategory')
          )}
          {loading ? (
            <Loader2 className="ml-2 h-4 w-4 shrink-0 animate-spin" />
          ) : (
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[max(200px,var(--radix-popover-trigger-width))] p-0">
        <Command
          onSubmit={(e) => {
            e.preventDefault()
          }}
        >
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder={t('searchCategories')}
          />
          <CreateCategoryDialog
            type={type}
            initialName={search}
            onSuccessCallback={onSuccessCallback}
          />
          <CommandEmpty className="p-2">
            <p className="text-sm">{t('categoryNotFound')}</p>
            <p className="text-xs text-muted-foreground">
              {t('createANewCategory')}
            </p>
          </CommandEmpty>
          <CommandGroup>
            <CommandList>
              <CommandItem
                onSelect={() => {
                  setValue('')
                  setOpen(false)
                }}
              >
                {t('noCategory')}
              </CommandItem>
              {categoriesQuery.data &&
                categoriesQuery.data
                  .filter(
                    (category: Category) => category.name !== UNCATEGORIZED,
                  )
                  .map((category: Category) => (
                    <CommandItem
                      key={category.name}
                      onSelect={() => {
                        setValue(category.name)
                        setOpen((prev) => !prev)
                      }}
                    >
                      <CategoryRow category={category} />
                      <Check
                        className={cn(
                          'mr-2 h-4 w-4 opacity-0',
                          value === category.name && 'opacity-100',
                        )}
                      />
                    </CommandItem>
                  ))}
            </CommandList>
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

function CategoryRow({ category }: { category: Category }) {
  const categoryName = useCategoryName()
  return (
    <div className="flex items-center gap-2">
      <span role="img">{category.icon}</span>
      <span>{categoryName(category.name)}</span>
    </div>
  )
}
