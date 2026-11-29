"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useId, useMemo } from "react"
import { Controller, useForm, type Control, type FieldPath } from "react-hook-form"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { isAppError } from "@/services/core/errors"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { Button } from "@/shared/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/shared/ui/field"
import { Input } from "@/shared/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select"
import { Spinner } from "@/shared/ui/spinner"
import { Textarea } from "@/shared/ui/textarea"

import { createLeadFormSchema, LEAD_SOURCES, leadFormToInput, type LeadFormValues } from "../schemas"
import type { CreateLeadInput } from "../types"

/** Service xatosidagi maydon yo‘li → forma maydoni. */
const SERVER_FIELD_MAP: Record<string, FieldPath<LeadFormValues>> = {
  centerName: "centerName",
  contactName: "contactName",
  phone: "phone",
  city: "city",
  dealAmount: "dealAmount",
  "nextAction.dueAt": "nextActionDue",
}

interface LeadFormProps {
  mode: "create" | "edit"
  defaultValues: LeadFormValues
  cancelHref: string
  /** Muvaffaqiyatli bo‘lsa — resolve, xato bo‘lsa — AppError bilan reject. */
  onSubmit: (input: CreateLeadInput) => Promise<unknown>
}

export function LeadForm({ mode, defaultValues, cancelHref, onSubmit }: LeadFormProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const schema = useMemo(() => createLeadFormSchema(t), [t])
  const form = useForm<LeadFormValues>({ resolver: zodResolver(schema), defaultValues })
  const { isSubmitting } = form.formState
  // Activity: tark etilgan sahifa yashirin saqlanadi — ID'lar ikki forma orasida to‘qnashmasligi uchun.
  const idPrefix = useId()

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit(leadFormToInput(values))
      if (mode === "create") form.reset(defaultValues)
    } catch (error) {
      const fieldErrors = isAppError(error) ? error.fieldErrors : undefined
      for (const path of Object.keys(fieldErrors ?? {})) {
        const field = SERVER_FIELD_MAP[path]
        if (field) form.setError(field, { message: t("sales.validation.required") })
      }
      toast.error(errorMessage(error))
    }
  })

  return (
    <form noValidate onSubmit={submit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("sales.form.sections.main")}</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <TextField
              idPrefix={idPrefix}
              control={form.control}
              name="centerName"
              label={t("sales.form.centerName")}
              placeholder={t("sales.form.centerNamePlaceholder")}
              autoFocus={mode === "create"}
            />
            <TextField
              idPrefix={idPrefix}
              control={form.control}
              name="city"
              label={t("sales.form.city")}
              placeholder={t("sales.form.cityPlaceholder")}
            />
            <TextField
              idPrefix={idPrefix}
              control={form.control}
              name="contactName"
              label={t("sales.form.contactName")}
              placeholder={t("sales.form.contactNamePlaceholder")}
              autoComplete="off"
            />
            <TextField
              idPrefix={idPrefix}
              control={form.control}
              name="phone"
              label={t("sales.form.phone")}
              placeholder={t("sales.form.phonePlaceholder")}
              type="tel"
              inputMode="tel"
            />
            <Controller
              name="source"
              control={form.control}
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor={`${idPrefix}-source`}>{t("sales.form.source")}</FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id={`${idPrefix}-source`} className="w-full" onBlur={field.onBlur}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {LEAD_SOURCES.map((source) => (
                        <SelectItem key={source} value={source}>
                          {t(`enums.leadSource.${source}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
            />
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("sales.form.sections.deal")}</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <TextField
              idPrefix={idPrefix}
              control={form.control}
              name="dealAmount"
              label={t("sales.form.amount")}
              optional={t("sales.form.optional")}
              placeholder={t("sales.form.amountPlaceholder")}
              inputMode="numeric"
              className="md:col-span-2"
            />
            <TextField
              idPrefix={idPrefix}
              control={form.control}
              name="nextActionText"
              label={t("sales.form.nextAction")}
              optional={t("sales.form.optional")}
              placeholder={t("sales.form.nextActionPlaceholder")}
            />
            <TextField
              idPrefix={idPrefix}
              control={form.control}
              name="nextActionDue"
              label={t("sales.form.nextActionDue")}
              type="date"
            />
            <Controller
              name="notes"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid} className="md:col-span-2">
                  <FieldLabel htmlFor={`${idPrefix}-notes`}>
                    {t("sales.form.notes")}
                    <span className="font-normal text-muted-foreground">({t("sales.form.optional")})</span>
                  </FieldLabel>
                  <Textarea
                    {...field}
                    id={`${idPrefix}-notes`}
                    rows={3}
                    placeholder={t("sales.form.notesPlaceholder")}
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
          </FieldGroup>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button asChild variant="outline" disabled={isSubmitting}>
          <Link href={cancelHref}>{t("sales.form.cancel")}</Link>
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Spinner />}
          {isSubmitting
            ? t("sales.form.saving")
            : mode === "create"
              ? t("sales.form.submitCreate")
              : t("sales.form.submitEdit")}
        </Button>
      </div>
    </form>
  )
}

interface TextFieldProps extends Omit<React.ComponentProps<typeof Input>, "name" | "id"> {
  idPrefix: string
  control: Control<LeadFormValues>
  name: FieldPath<LeadFormValues>
  label: string
  optional?: string
}

function TextField({ idPrefix, control, name, label, optional, className, ...inputProps }: TextFieldProps) {
  const id = `${idPrefix}-${name}`
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className={className}>
          <FieldLabel htmlFor={id}>
            {label}
            {optional && <span className="font-normal text-muted-foreground">({optional})</span>}
          </FieldLabel>
          <Input {...inputProps} {...field} id={id} aria-invalid={fieldState.invalid} />
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  )
}
