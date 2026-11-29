"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useId, useMemo } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { isAppError } from "@/services/core/errors"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { dateKey } from "@/shared/lib/datetime"
import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/shared/ui/field"
import { Input } from "@/shared/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select"
import { Spinner } from "@/shared/ui/spinner"
import { Textarea } from "@/shared/ui/textarea"

import { useCreateTransaction, useUpdateTransaction } from "../hooks/use-finance"
import {
  categoriesFor,
  createTransactionFormSchema,
  emptyTransactionForm,
  PAYMENT_METHODS,
  transactionFormToInput,
  transactionToFormValues,
  type TransactionFormValues,
} from "../schemas"
import type { Transaction, TransactionType } from "../types"
import { CenterCombobox } from "./center-combobox"

export type TransactionDialogMode = { kind: "create"; type: TransactionType } | { kind: "edit"; transaction: Transaction }

interface TransactionFormDialogProps {
  mode: TransactionDialogMode
  open: boolean
  onOpenChange: (open: boolean) => void
}

const TYPES: TransactionType[] = ["income", "expense"]

/** Kirim yoki chiqim qo‘shish / tahrirlash. Ochilishda `key` bilan qayta yaratiladi (toza holat). */
export function TransactionFormDialog({ mode, open, onOpenChange }: TransactionFormDialogProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const idPrefix = useId()
  const create = useCreateTransaction()
  const update = useUpdateTransaction()
  const original = mode.kind === "edit" ? mode.transaction : undefined
  const schema = useMemo(() => createTransactionFormSchema(t), [t])
  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(schema),
    defaultValues: original ? transactionToFormValues(original) : emptyTransactionForm(mode.kind === "create" ? mode.type : "income"),
  })
  const type = useWatch({ control: form.control, name: "type" })
  const { isSubmitting } = form.formState

  const title =
    mode.kind === "edit"
      ? t("finance.form.editTitle")
      : type === "income"
        ? t("finance.form.createIncome")
        : t("finance.form.createExpense")

  const changeType = (next: TransactionType) => {
    if (next === type) return
    form.setValue("type", next)
    form.setValue("category", categoriesFor(next)[0], { shouldValidate: form.formState.isSubmitted })
  }

  const submit = form.handleSubmit(async (values) => {
    try {
      const input = transactionFormToInput(values, original)
      if (original) {
        await update.mutateAsync({ id: original._id, input })
        toast.success(t("finance.form.updated"))
      } else {
        await create.mutateAsync(input)
        toast.success(t("finance.form.created"))
      }
      onOpenChange(false)
    } catch (error) {
      const fieldErrors = isAppError(error) ? error.fieldErrors : undefined
      for (const [path, code] of Object.entries(fieldErrors ?? {})) {
        if (!(path in values)) continue
        form.setError(path as keyof TransactionFormValues, {
          message: code === "future" ? t("finance.validation.future") : t("finance.validation.required"),
        })
      }
      toast.error(errorMessage(error))
    }
  })

  const id = (name: string) => `${idPrefix}-${name}`

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {original ? original.description : t("finance.form.createDescription")}
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={submit} className="space-y-5">
          {/* Turi: kirim yoki chiqim (segmentli tanlov) */}
          <div role="radiogroup" aria-label={t("finance.form.type")} className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            {TYPES.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={type === value}
                onClick={() => changeType(value)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2",
                  type === value ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t(`enums.transactionType.${value}`)}
              </button>
            ))}
          </div>

          <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Controller
              name="category"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={id("category")}>{t("finance.form.category")}</FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id={id("category")} className="w-full" aria-invalid={fieldState.invalid}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categoriesFor(type).map((category) => (
                        <SelectItem key={category} value={category}>
                          {t(`enums.transactionCategory.${category}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
            <Controller
              name="amount"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={id("amount")}>{t("finance.form.amount")}</FieldLabel>
                  <Input
                    {...field}
                    id={id("amount")}
                    inputMode="numeric"
                    placeholder={t("finance.form.amountPlaceholder")}
                    aria-invalid={fieldState.invalid}
                    autoFocus={mode.kind === "create"}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
            <Controller
              name="date"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={id("date")}>{t("finance.form.date")}</FieldLabel>
                  <Input {...field} id={id("date")} type="date" max={dateKey(new Date())} aria-invalid={fieldState.invalid} />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
            <Controller
              name="method"
              control={form.control}
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor={id("method")}>{t("finance.form.method")}</FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id={id("method")} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_METHODS.map((method) => (
                        <SelectItem key={method} value={method}>
                          {t(`enums.paymentMethod.${method}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
            />
            <Controller
              name="centerId"
              control={form.control}
              render={({ field }) => (
                <Field className="sm:col-span-2">
                  <FieldLabel htmlFor={id("center")}>
                    {t("finance.form.center")}
                    <span className="font-normal text-muted-foreground">({t("finance.form.optional")})</span>
                  </FieldLabel>
                  <CenterCombobox
                    id={id("center")}
                    value={field.value}
                    onChange={field.onChange}
                    fallbackName={original?.centerName}
                  />
                </Field>
              )}
            />
            <Controller
              name="description"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid} className="sm:col-span-2">
                  <FieldLabel htmlFor={id("description")}>{t("finance.form.description")}</FieldLabel>
                  <Textarea
                    {...field}
                    id={id("description")}
                    rows={2}
                    placeholder={t("finance.form.descriptionPlaceholder")}
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
          </FieldGroup>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              {t("finance.form.cancel")}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Spinner />}
              {isSubmitting
                ? t("finance.form.saving")
                : original
                  ? t("finance.form.submitEdit")
                  : t("finance.form.submitCreate")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
