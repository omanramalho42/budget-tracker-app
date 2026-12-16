'use client'

import React, { useEffect, useState } from 'react'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { UserSettings } from '@prisma/client'

import {
  CARD_COLORS,
  CreditCardSchema,
  CreditCardSchemaType,
} from '@/schema/account'

import { CreateCreditCard, UpdateCreditCard } from '../_actions/accounts'

import { GetAccountsResponseType } from '@/app/api/accounts/route'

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
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import MoneyInput from '@/components/money-input'
import { CreditCardVisual } from '@/components/credit-card-visual'

import { Currencies } from '@/lib/currencies'
import { GetFormatterForCurrency } from '@/lib/helpers'
import { formatDayMonth, getNextInvoiceDates } from '@/lib/credit-card'
import { cn } from '@/lib/utils'

import { CalendarClock, Check, Loader2, PlusSquare } from 'lucide-react'

type CardAccount = GetAccountsResponseType[number]

interface CreditCardDialogProps {
  // com um cartão, o diálogo edita; sem, cadastra um novo
  card?: CardAccount
  trigger?: React.ReactNode
  onSuccessCallback?: () => void
}

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)

function defaultsFor(card?: CardAccount): Partial<CreditCardSchemaType> {
  return {
    name: card?.name ?? '',
    creditLimit: card?.creditLimit ?? undefined,
    closingDay: card?.closingDay ?? undefined,
    dueDay: card?.dueDay ?? undefined,
    color: card?.color ?? CARD_COLORS[0],
    isDefault: card?.isDefault ?? false,
  }
}

function CreditCardDialog({
  card,
  trigger,
  onSuccessCallback,
}: CreditCardDialogProps) {
  const isEdit = !!card
  const [open, setOpen] = useState(false)

  const userSettings = useQuery<UserSettings>({
    queryKey: ['userSettings'],
    queryFn: () => fetch('/api/user-settings').then((res) => res.json()),
  })
  // o cartão usa a moeda escolhida no /wizard (normalmente real)
  const currency =
    card?.currency ||
    (Currencies.some((c) => c.value === userSettings.data?.currency)
      ? userSettings.data!.currency
      : 'BRL')
  const currencySymbol =
    Currencies.find((c) => c.value === currency)?.label.split(' ')[0] || 'R$'
  const formatter = GetFormatterForCurrency(currency)

  const form = useForm<CreditCardSchemaType>({
    resolver: zodResolver(CreditCardSchema),
    defaultValues: defaultsFor(card),
  })

  // ao abrir para editar, carrega os valores atuais do cartão
  useEffect(() => {
    if (open) form.reset(defaultsFor(card))
  }, [open, card, form])

  const values = form.watch()
  const nextDates =
    values.closingDay && values.dueDay
      ? getNextInvoiceDates(Number(values.closingDay), Number(values.dueDay))
      : null

  const queryClient = useQueryClient()
  const toastId = card ? `credit-card-${card.id}` : 'create-credit-card'

  const { mutate, isPending } = useMutation({
    // wrapper: o React Query passa um 2º argumento que Server Actions não aceitam
    mutationFn: (data: CreditCardSchemaType) =>
      card
        ? UpdateCreditCard({ ...data, id: card.id })
        : CreateCreditCard(data),
    onSuccess: async (saved) => {
      toast.success(
        isEdit
          ? `Cartão ${saved.name} atualizado`
          : `Cartão ${saved.name} cadastrado 🎉`,
        { id: toastId },
      )
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      await queryClient.invalidateQueries({ queryKey: ['overview'] })
      form.reset(defaultsFor())
      onSuccessCallback?.()
      setOpen(false)
    },
    onError: (error) => {
      toast.error(error.message || 'Aconteceu algo de errado', { id: toastId })
    },
  })

  const onSubmit = (data: CreditCardSchemaType) => {
    toast.loading(isEdit ? 'Salvando cartão...' : 'Cadastrando cartão...', {
      id: toastId,
    })
    mutate(data)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button className="w-full gap-2 text-sm sm:w-auto">
            <PlusSquare className="h-4 w-4" />
            Novo cartão
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[95vh] w-[95vw] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? 'Editar cartão' : 'Cadastrar cartão'}
          </DialogTitle>
          <DialogDescription>
            Informe o limite e os dias da fatura para acompanhar quanto ainda dá
            para gastar e quando pagar.
          </DialogDescription>
        </DialogHeader>

        {/* palco escuro com a pré-visualização do cartão */}
        <div className="overflow-hidden rounded-xl bg-zinc-950 px-8 pb-6 pt-4">
          <div className="mx-auto w-full max-w-xs">
            <CreditCardVisual
              stacked
              name={values.name}
              color={values.color || CARD_COLORS[0]}
              amountLabel="Limite"
              amount={formatter.format(Number(values.creditLimit) || 0)}
              closingDay={values.closingDay}
              dueDay={values.dueDay}
            />
          </div>
        </div>

        <Form {...form}>
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome do cartão</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Ex.: Nubank, Itaú Platinum"
                      maxLength={40}
                      autoComplete="off"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <MoneyInput
              form={form}
              currency={currency}
              name="creditLimit"
              label={currency === 'BRL' ? 'Limite em reais' : 'Limite'}
              placeholder={`${currencySymbol} 0,00`}
            />

            <div className="grid grid-cols-2 gap-3">
              <DayField
                control={form.control}
                name="closingDay"
                label="Dia do fechamento"
              />
              <DayField
                control={form.control}
                name="dueDay"
                label="Dia do vencimento"
              />
            </div>
            <p className="-mt-2 text-xs text-muted-foreground">
              Dia 29, 30 ou 31 em mês mais curto vira o último dia do mês.
            </p>

            {nextDates && (
              <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-3 text-sm">
                <CalendarClock className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>
                  Próxima fatura fecha em{' '}
                  <strong>{formatDayMonth(nextDates.closing)}</strong> e vence
                  em <strong>{formatDayMonth(nextDates.due)}</strong>
                </span>
              </div>
            )}

            <FormField
              control={form.control}
              name="color"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Cor</FormLabel>
                  <div className="flex flex-wrap gap-2">
                    {CARD_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        aria-label={`Cor ${color}`}
                        aria-pressed={field.value === color}
                        onClick={() => field.onChange(color)}
                        className={cn(
                          'flex h-8 w-8 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition',
                          field.value === color && 'ring-2 ring-foreground',
                        )}
                        style={{ backgroundColor: color }}
                      >
                        {field.value === color && (
                          <Check className="h-4 w-4 text-white drop-shadow" />
                        )}
                      </button>
                    ))}
                  </div>
                </FormItem>
              )}
            />

            {!card?.isDefault && (
              <FormField
                control={form.control}
                name="isDefault"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-3 rounded-lg border p-3">
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <div className="space-y-0.5">
                      <FormLabel>Cartão padrão</FormLabel>
                      <FormDescription>
                        Já vem selecionado ao criar transações
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />
            )}
          </form>
        </Form>

        <DialogFooter className="gap-2 sm:gap-0">
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              Cancelar
            </Button>
          </DialogClose>
          <Button
            type="button"
            disabled={isPending}
            onClick={form.handleSubmit(onSubmit)}
          >
            {isPending ? (
              <Loader2 className="animate-spin" />
            ) : isEdit ? (
              'Salvar alterações'
            ) : (
              'Cadastrar cartão'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default CreditCardDialog

function DayField({
  control,
  name,
  label,
}: {
  control: ReturnType<typeof useForm<CreditCardSchemaType>>['control']
  name: 'closingDay' | 'dueDay'
  label: string
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <Select
            value={field.value ? String(field.value) : undefined}
            onValueChange={(v) => field.onChange(Number(v))}
          >
            <FormControl>
              <SelectTrigger>
                <SelectValue placeholder="Dia" />
              </SelectTrigger>
            </FormControl>
            <SelectContent className="max-h-64">
              {DAYS.map((day) => (
                <SelectItem key={day} value={String(day)}>
                  Dia {String(day).padStart(2, '0')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
