"use client";

import { useTranslations } from "next-intl";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import MoneyInput from "@/components/money-input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { formatMoney, localToday, remindersKey } from "@/lib/reminders";
import { PayReminderSchema, type PayReminderInput } from "@/schema/reminder";

import { PayReminder, type ReminderItem } from "../_actions/reminders";
import AccountPicker from "../_components/account-picker";

export function PayDialog({
  reminder,
  onClose,
}: {
  reminder: ReminderItem;
  onClose: () => void;
}) {
  const t = useTranslations("Reminders");
  const client = useQueryClient();
  const receivable = reminder.kind === "receivable";
  const form = useForm<PayReminderInput>({
    resolver: zodResolver(PayReminderSchema),
    defaultValues: {
      id: reminder.id,
      amount: reminder.remaining,
      date: localToday(),
      accountId: null,
      seen: { dueDate: reminder.dueDate, paidAmount: reminder.paidAmount },
    },
  });
  const pay = useMutation({
    mutationFn: (values: PayReminderInput) => PayReminder(values),
    onSuccess: () => {
      toast.success(t("registered"));
      onClose();
      // o lançamento muda saldos, histórico e análises de outras telas
      return client.invalidateQueries();
    },
    onError: () => {
      toast.error(t("couldntRegister"));
      onClose();
      return client.invalidateQueries({ queryKey: remindersKey });
    },
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pay.isPending) onClose();
      }}
    >
      <DialogContent className="w-[95vw] max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t(receivable ? "receiveTitle" : "payTitle", {
              title: reminder.title,
            })}
          </DialogTitle>
          <DialogDescription>
            {receivable
              ? t("receiveDescription", {
                  remaining: formatMoney(reminder.remaining, reminder.currency),
                })
              : t("payDescription")}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((values) => pay.mutate(values))}
          >
            <MoneyInput
              form={form}
              name="amount"
              label={t("amount")}
              placeholder="0,00"
              currency={reminder.currency}
            />
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("date")}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="accountId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("account")}</FormLabel>
                  <AccountPicker
                    value={field.value}
                    onChange={field.onChange}
                  />
                </FormItem>
              )}
            />
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={pay.isPending}
                onClick={onClose}
              >
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={pay.isPending}>
                {pay.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {t(receivable ? "confirmReceive" : "confirmPay")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
