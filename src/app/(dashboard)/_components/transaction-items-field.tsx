'use client'

import { useTranslations } from 'next-intl'
import React, { useState } from 'react'

import { useFieldArray, UseFormReturn } from 'react-hook-form'

import {
  CreateTransactionSchemaType,
  type TransactionItemSchemaType,
} from '@/schema/transaction'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'

import { useMoney } from '@/hooks/use-money'
import { itemSizeSchema, itemUnit, pricePerMeasure } from '@/lib/item-measures'
import { cn } from '@/lib/utils'
import { ChevronDown, ListPlus, Trash2 } from 'lucide-react'

import ItemKindSelect from './item-kind-select'
import ItemMeasureField from './item-measure-field'

interface TransactionItemsFieldProps {
  form: UseFormReturn<CreateTransactionSchemaType>
}

/** Medida do item, com o preço por kg ou litro se der para calcular. */
function ItemMeasure({
  item,
  format,
  onChange,
}: {
  item: TransactionItemSchemaType
  format: (value: number) => string
  onChange: React.ComponentProps<typeof ItemMeasureField>['onChange']
}) {
  const perMeasure = pricePerMeasure(item)
  return (
    <>
      <ItemMeasureField
        unit={itemUnit(item)}
        size={itemSizeSchema.parse(item.size ?? null)}
        itemName={item.name}
        onChange={onChange}
      />
      {perMeasure && perMeasure.price > 0 && (
        <p className="self-center text-xs text-muted-foreground">
          {format(perMeasure.price)}/{perMeasure.measure}
        </p>
      )}
    </>
  )
}

// Itens opcionais de uma nota/cupom fiscal. A IA preenche a lista ao escanear
// um recibo, e o usuário pode adicionar, editar ou remover itens à mão.
export default function TransactionItemsField({
  form,
}: TransactionItemsFieldProps) {
  const t = useTranslations('TransactionItemsField')
  const moneyFormatter = useMoney()
  const [open, setOpen] = useState(false)

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'items',
  })

  const items = form.watch('items') || []
  const amount = form.watch('amount') || 0
  const itemsTotal =
    items.reduce(
      (sum, item) => sum + Math.round((Number(item?.totalPrice) || 0) * 100),
      0,
    ) / 100

  const itemErrors = form.formState.errors.items

  const difference = Math.round((amount - itemsTotal) * 100) / 100

  // abre automaticamente quando a IA preenche itens
  React.useEffect(() => {
    if (fields.length > 0) setOpen(true)
  }, [fields.length])

  const updateItem = (
    index: number,
    key: 'quantity' | 'unitPrice' | 'totalPrice',
    value: number,
  ) => {
    form.setValue(`items.${index}.${key}`, value)
    const quantity = Number(form.getValues(`items.${index}.quantity`)) || 0
    const unitPrice = Number(form.getValues(`items.${index}.unitPrice`)) || 0

    if (key !== 'totalPrice') {
      form.setValue(
        `items.${index}.totalPrice`,
        Math.round(quantity * unitPrice * 100) / 100,
      )
    }
  }

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="rounded-lg border"
    >
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between p-3 text-left text-sm"
        >
          <span className="flex flex-col">
            <span className="font-medium">
              {t('receiptItems')}{' '}
              <span className="text-muted-foreground">{t('optional')}</span>
            </span>
            <span className="text-xs text-muted-foreground">
              {fields.length > 0
                ? t('itemsSummary', { count: fields.length, itemsTotal: moneyFormatter.format(itemsTotal) })
                : t('breakDownThisPurchaseEG')}
            </span>
          </span>
          <ChevronDown
            className={cn('h-4 w-4 transition-transform', open && 'rotate-180')}
          />
        </button>
      </CollapsibleTrigger>

      <CollapsibleContent className="space-y-2 border-t p-3">
        {fields.length > 0 && (
          <div className="hidden grid-cols-[1fr_70px_100px_100px_32px] gap-2 px-1 text-xs text-muted-foreground sm:grid">
            <span>{t('item')}</span>
            <span>{t('qty')}</span>
            <span>{t('unitPrice')}</span>
            <span>{t('total')}</span>
            <span />
          </div>
        )}

        {fields.map((field, index) => (
          <div
            key={field.id}
            className="grid grid-cols-[1fr_32px] gap-2 sm:grid-cols-[1fr_70px_100px_100px_32px]"
          >
            <Input
              placeholder={t('itemName')}
              aria-invalid={!!itemErrors?.[index]?.name}
              className={cn(itemErrors?.[index]?.name && 'border-rose-500')}
              {...form.register(`items.${index}.name`)}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="sm:hidden"
              onClick={() => remove(index)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
            <div className="col-span-2 grid grid-cols-3 gap-2 sm:col-span-3 sm:grid-cols-[70px_100px_100px]">
              <Input
                type="number"
                step="0.001"
                min={0.001}
                aria-label={t('quantity')}
                aria-invalid={!!itemErrors?.[index]?.quantity}
                className={cn(
                  itemErrors?.[index]?.quantity && 'border-rose-500',
                )}
                value={items[index]?.quantity ?? ''}
                onChange={(e) =>
                  updateItem(index, 'quantity', Number(e.target.value))
                }
              />
              <Input
                type="number"
                step="0.01"
                min={0}
                aria-label={t('unitPrice2')}
                value={items[index]?.unitPrice ?? ''}
                onChange={(e) =>
                  updateItem(index, 'unitPrice', Number(e.target.value))
                }
              />
              <Input
                type="number"
                step="0.01"
                min={0}
                aria-label={t('totalPrice')}
                value={items[index]?.totalPrice ?? ''}
                onChange={(e) =>
                  updateItem(index, 'totalPrice', Number(e.target.value))
                }
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hidden sm:inline-flex"
              onClick={() => remove(index)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
            <div className="col-span-full grid gap-2 sm:grid-cols-2">
              <ItemKindSelect
                value={items[index]?.kind ?? null}
                itemName={items[index]?.name ?? ''}
                onChange={(kind) => form.setValue(`items.${index}.kind`, kind)}
              />
              {items[index]?.kind === 'service' && (
                <Input
                  className="h-8 text-xs"
                  placeholder={t('detailsEG2015Gol1')}
                  aria-label={t('serviceDetails')}
                  maxLength={120}
                  {...form.register(`items.${index}.detail`)}
                />
              )}
              {items[index] && items[index].kind !== 'service' && (
                <ItemMeasure
                  item={items[index]}
                  format={moneyFormatter.format}
                  onChange={({ unit, size }) => {
                    form.setValue(`items.${index}.unit`, unit)
                    form.setValue(`items.${index}.size`, size)
                  }}
                />
              )}
            </div>
          </div>
        ))}

        {Array.isArray(itemErrors) && itemErrors.some(Boolean) && (
          <p className="text-xs text-rose-500">
            {itemErrors
              .map((error, index) => {
                if (!error) return null
                const fields = [
                  error.name && t('nameIsRequired'),
                  error.quantity && t('quantityMustBeGreaterThanZero'),
                  error.unitPrice && t('invalidUnitPrice'),
                  error.totalPrice && t('invalidTotal'),
                ].filter(Boolean)
                return t('itemProblem', { index: index + 1, value: fields.join(', ') })
              })
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() =>
              append({ name: '', quantity: 1, unitPrice: 0, totalPrice: 0 })
            }
          >
            <ListPlus className="h-4 w-4" />
            {t('addItem')}
          </Button>

          {fields.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <span
                className={cn(
                  Math.abs(difference) < 0.01
                    ? 'text-emerald-500'
                    : 'text-amber-500',
                )}
              >
                {Math.abs(difference) < 0.01
                  ? t('theItemsAddUpToThe')
                  : t('differenceFromTotal', { difference: moneyFormatter.format(difference) })}
              </span>
              {Math.abs(difference) >= 0.01 && itemsTotal > 0 && (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-xs"
                  onClick={() =>
                    form.setValue('amount', itemsTotal, {
                      shouldValidate: true,
                    })
                  }
                >
                  {t('useTheSumAsTheTotal')}
                </Button>
              )}
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
