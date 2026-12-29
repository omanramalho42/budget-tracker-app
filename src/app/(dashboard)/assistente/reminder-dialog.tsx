'use client'

import { useTranslations } from 'next-intl'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import MoneyInput from '@/components/money-input'
import { PhoneInput } from '@/components/phone-input'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { Input } from '@/components/ui/input'
import {
  DAYS_BEFORE,
  DEBTOR_CHANNELS,
  formatHour,
  RECURRENCES,
  REMINDER_HOURS,
  remindersKey,
  type ReminderKind,
} from '@/lib/reminders'
import { reminderErrorReason } from '@/lib/reminder-error'
import { ReminderSchema, type ReminderInput } from '@/schema/reminder'

import {
  CreateReminder,
  UpdateReminder,
  type ReminderAccess,
  type ReminderItem,
} from '../_actions/reminders'
import CategoryPicker from '../_components/category-picker'
import {
  CreationTabs,
  requestCreation,
  type CreationView,
} from './creation-tabs'

const selectClass =
  'h-10 w-full rounded-md border bg-background px-3 text-base md:text-sm'

export function ReminderDialog({
  kind,
  reminder,
  available,
  onClose,
  onSwitchKind,
}: {
  kind: ReminderKind
  reminder?: ReminderItem
  available: ReminderAccess['channels']
  onClose: () => void
  onSwitchKind: (kind: ReminderKind) => void
}) {
  const t = useTranslations('Reminders')
  const client = useQueryClient()
  const receivable = kind === 'receivable'
  const form = useForm<ReminderInput>({
    resolver: zodResolver(ReminderSchema),
    defaultValues: {
      kind,
      title: reminder?.title ?? '',
      amount: reminder?.amount,
      dueDate: reminder?.dueDate ?? '',
      recurrence: reminder
        ? reminder.recurrence
        : receivable
          ? null
          : 'MONTHLY',
      daysBefore: reminder?.daysBefore ?? (receivable ? 0 : 3),
      hour: reminder?.hour ?? (receivable ? 9 : 8),
      phone: reminder?.phone ?? '',
      channels:
        reminder?.channels ??
        // a ligação gasta créditos: só com a escolha da pessoa
        DEBTOR_CHANNELS.filter((channel) => channel !== 'call'),
      category: reminder?.category?.name ?? '',
    },
  })
  const save = useMutation({
    mutationFn: (values: ReminderInput) =>
      reminder
        ? UpdateReminder({ ...values, id: reminder.id })
        : CreateReminder(values),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: remindersKey })
      toast.success(t('saved'))
      onClose()
    },
    onError: (error) =>
      toast.error(t(`errors.${reminderErrorReason(error) ?? 'save'}`)),
  })

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !save.isPending) onClose()
      }}
    >
      <DialogContent className="flex max-h-[min(94dvh,920px)] w-[calc(100vw-1rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0 shadow-2xl">
        {!reminder && (
          <CreationTabs
            active={kind}
            disabled={save.isPending}
            onSelect={(view: CreationView) => {
              if (view === kind) return
              if (view === 'assistant') {
                if (requestCreation(view)) onClose()
              } else onSwitchKind(view)
            }}
          />
        )}
        <DialogHeader className="shrink-0 border-b px-5 py-5 pr-12 text-left sm:px-7">
          <DialogTitle>
            {reminder
              ? t(receivable ? 'editReceivable' : 'editPayable')
              : t(receivable ? 'newReceivable' : 'newPayable')}
          </DialogTitle>
          <DialogDescription>{t('formDescription')}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={form.handleSubmit((values) => save.mutate(values))}
          >
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t(receivable ? 'personName' : 'billName')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        maxLength={60}
                        placeholder={t(
                          receivable ? 'personExample' : 'billExample',
                        )}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <MoneyInput
                  form={form}
                  name="amount"
                  label={t('amount')}
                  placeholder="0,00"
                  currency={reminder?.currency}
                />
                <FormField
                  control={form.control}
                  name="dueDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t(receivable ? 'agreedDate' : 'dueDate')}
                      </FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="recurrence"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('repeats')}</FormLabel>
                      <FormControl>
                        <select
                          className={selectClass}
                          value={field.value ?? ''}
                          onChange={(event) =>
                            field.onChange(event.target.value || null)
                          }
                        >
                          <option value="">{t('once')}</option>
                          {RECURRENCES.map((value) => (
                            <option key={value} value={value}>
                              {t(value)}
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="daysBefore"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('notify')}</FormLabel>
                      <FormControl>
                        <select
                          className={selectClass}
                          value={field.value}
                          onChange={(event) =>
                            field.onChange(Number(event.target.value))
                          }
                        >
                          {DAYS_BEFORE.map((days) => (
                            <option key={days} value={days}>
                              {days
                                ? t('notifyBefore', { days })
                                : t('notifyOnDay')}
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="hour"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>{t('hour')}</FormLabel>
                      <FormControl>
                        <select
                          className={selectClass}
                          value={field.value}
                          onChange={(event) =>
                            field.onChange(Number(event.target.value))
                          }
                        >
                          {REMINDER_HOURS.map((hour) => (
                            <option key={hour} value={hour}>
                              {formatHour(hour)}
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <FormDescription>
                        {t(receivable ? 'hourReceivable' : 'hourPayable')}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              {receivable && (
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('phone')}</FormLabel>
                      <FormControl>
                        <PhoneInput autoComplete="off" {...field} />
                      </FormControl>
                      <FormDescription>{t('phoneHint')}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              {receivable && (
                <FormField
                  control={form.control}
                  name="channels"
                  render={({ field }) => (
                    <FormItem>
                      <fieldset className="space-y-2">
                        <legend className="text-sm font-medium">
                          {t('debtorChannels')}
                        </legend>
                        {DEBTOR_CHANNELS.map((channel) => (
                          <label
                            key={channel}
                            className="flex min-h-9 items-center gap-2 text-sm"
                          >
                            <Checkbox
                              checked={
                                available[channel] &&
                                field.value.includes(channel)
                              }
                              disabled={!available[channel]}
                              onCheckedChange={(checked) =>
                                field.onChange(
                                  DEBTOR_CHANNELS.filter((item) =>
                                    item === channel
                                      ? checked === true
                                      : field.value.includes(item),
                                  ),
                                )
                              }
                            />
                            {t(`channelNames.${channel}`)}
                            {!available[channel] && (
                              <span className="text-xs text-muted-foreground">
                                {t('channelUnavailable')}
                              </span>
                            )}
                          </label>
                        ))}
                      </fieldset>
                      <FormDescription>
                        {t('debtorChannelsHint')}
                      </FormDescription>
                      {available.call && field.value.includes('call') && (
                        <FormDescription>{t('debtorCallHint')}</FormDescription>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>{t('category')}</FormLabel>
                    <CategoryPicker
                      type={receivable ? 'income' : 'expanse'}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  </FormItem>
                )}
              />
            </div>
            <DialogFooter className="shrink-0 gap-2 border-t bg-card px-5 py-4 sm:px-7">
              <Button
                type="button"
                variant="secondary"
                disabled={save.isPending}
                onClick={onClose}
              >
                {t('cancel')}
              </Button>
              <Button
                type="submit"
                disabled={save.isPending}
                className="bg-orange-600 text-white hover:bg-orange-700"
              >
                {save.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {t('save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
