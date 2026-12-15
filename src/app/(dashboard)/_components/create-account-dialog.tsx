'use client'

import React, { useEffect, useState } from 'react'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import {
  BANK_ACCOUNT_TYPES,
  BANK_INSTITUTIONS,
  BankAccountTypeLabel,
  CreateBankAccountSchema,
  CreateBankAccountSchemaType,
} from '@/schema/account'

import { CreateBankAccount } from '../_actions/accounts'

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
import { Currencies } from '@/lib/currencies'
import { UserSettings } from '@prisma/client'

import { Loader2, PlusSquare } from 'lucide-react'

interface CreateAccountDialogProps {
  trigger?: React.ReactNode
  onSuccessCallback?: () => void
}

function CreateAccountDialog({
  trigger,
  onSuccessCallback,
}: CreateAccountDialogProps) {
  const [open, setOpen] = useState<boolean>(false)

  // a moeda da conta começa com a moeda escolhida no /wizard
  const userSettings = useQuery<UserSettings>({
    queryKey: ['userSettings'],
    queryFn: () => fetch('/api/user-settings').then((res) => res.json()),
  })
  // enquanto as configurações não carregam não há moeda padrão: o campo fica
  // vazio e, se o usuário não escolher, o servidor usa a moeda salva
  const userCurrency = Currencies.some(
    (c) => c.value === userSettings.data?.currency,
  )
    ? (userSettings.data!.currency as CreateBankAccountSchemaType['currency'])
    : undefined

  const form = useForm<CreateBankAccountSchemaType>({
    resolver: zodResolver(CreateBankAccountSchema),
    defaultValues: {
      name: '',
      institution: undefined,
      type: 'CHECKING',
      initialBalance: 0,
      creditLimit: null,
      isDefault: false,
      currency: userCurrency,
    },
  })

  // ao abrir, a moeda acompanha a moeda atual do usuário (se não foi mudada)
  useEffect(() => {
    if (open && userCurrency && !form.formState.dirtyFields.currency) {
      form.setValue('currency', userCurrency)
    }
  }, [open, userCurrency, form])

  const currency = form.watch('currency') || userCurrency || 'BRL'
  const currencySymbol =
    Currencies.find((c) => c.value === currency)?.label.split(' ')[0] || 'R$'

  const queryClient = useQueryClient()

  const { mutate, isPending } = useMutation({
    // wrapper: o React Query passa um 2º argumento (contexto com classes) que
    // Server Actions não aceitam
    mutationFn: (values: CreateBankAccountSchemaType) =>
      CreateBankAccount(values),
    onSuccess: async (account) => {
      form.reset({ ...form.formState.defaultValues, currency: userCurrency })
      toast.success(`Conta ${account.name} criada com sucesso 🎉`, {
        id: 'create-account',
      })
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      onSuccessCallback?.()
      setOpen(false)
    },
    onError: (error) => {
      toast.error(error.message || 'Aconteceu algo de errado', {
        id: 'create-account',
      })
    },
  })

  const onSubmit = (values: CreateBankAccountSchemaType) => {
    toast.loading('Criando conta...', { id: 'create-account' })
    mutate(values)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button className="w-full gap-2 text-sm sm:w-auto">
            <PlusSquare className="h-4 w-4" />
            Nova conta
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="w-[95vw] max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova conta</DialogTitle>
          <DialogDescription>
            Cadastre suas contas (ex.: Bradesco, Santander) para separar os
            saldos. Em breve elas poderão ser conectadas via Open Finance.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <FormField
              control={form.control}
              name="institution"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Banco / instituição</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value)
                      if (!form.getValues('name') && value !== 'Outro') {
                        form.setValue('name', value)
                      }
                    }}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione o banco" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {BANK_INSTITUTIONS.map((bank) => (
                        <SelectItem key={bank.name} value={bank.name}>
                          <span className="flex items-center gap-2">
                            <span
                              className="h-3 w-3 rounded-full"
                              style={{ backgroundColor: bank.color }}
                            />
                            {bank.name}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome da conta</FormLabel>
                  <FormControl>
                    <Input placeholder="Ex.: Bradesco corrente" {...field} />
                  </FormControl>
                  <FormDescription>
                    Como a conta vai aparecer no app
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {BANK_ACCOUNT_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {BankAccountTypeLabel[type]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="currency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Moeda</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Moeda padrão do app" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Currencies.map((c) => (
                        <SelectItem key={c.value} value={c.value}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Saldo e limite desta conta são mostrados nessa moeda
                  </FormDescription>
                </FormItem>
              )}
            />

            <MoneyInput
              form={form}
              allowNegative
              currency={currency}
              name="initialBalance"
              label="Saldo inicial"
              placeholder={`${currencySymbol} 0,00`}
            />

            <MoneyInput
              form={form}
              currency={currency}
              name="creditLimit"
              label={
                form.watch('type') === 'CREDIT_CARD'
                  ? 'Limite de crédito'
                  : 'Limite de crédito / cheque especial (opcional)'
              }
              placeholder={`${currencySymbol} 0,00`}
            />
            <p className="-mt-2 text-xs text-muted-foreground">
              Usado para mostrar quanto crédito ainda está disponível. Deixe
              zerado se a conta não tiver limite.
            </p>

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
                    <FormLabel>Conta padrão</FormLabel>
                    <FormDescription>
                      Já vem selecionada ao criar transações
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />
          </form>
        </Form>

        <DialogFooter className="gap-2 sm:gap-0">
          <DialogClose asChild>
            <Button
              type="button"
              variant="secondary"
              onClick={() => form.reset()}
            >
              Cancelar
            </Button>
          </DialogClose>
          <Button
            type="button"
            disabled={isPending}
            onClick={form.handleSubmit(onSubmit)}
          >
            {!isPending ? 'Criar' : <Loader2 className="animate-spin" />}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default CreateAccountDialog
