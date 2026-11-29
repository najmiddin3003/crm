"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useId, useMemo } from "react"
import { Controller, useForm, type Control, type FieldPath } from "react-hook-form"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { isAppError } from "@/services/core/errors"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { addMonthsToDateKey, dateKey } from "@/shared/lib/datetime"
import { Button } from "@/shared/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/shared/ui/field"
import { Input } from "@/shared/ui/input"
import { Spinner } from "@/shared/ui/spinner"
import { Textarea } from "@/shared/ui/textarea"

import {
  createCenterFormSchema,
  formValuesToInput,
  SERVER_FIELD_MAP,
  type CenterFormValues,
} from "../schemas"
import type { CreateCenterInput } from "../types"

const PRESETS = [
  { months: 1, key: "month1" },
  { months: 3, key: "month3" },
  { months: 6, key: "month6" },
  { months: 12, key: "year1" },
] as const

/** Service xato kodlari → forma xabarlari. */
const SERVER_CODE_MESSAGE = {
  required: "centers.validation.required",
  invalid: "centers.validation.required",
  date_order: "centers.validation.dateOrder",
} as const

interface CenterFormProps {
  mode: "create" | "edit"
  defaultValues: CenterFormValues
  /** Shahar maydoni uchun takliflar. */
  cities: string[]
  /** Izoh maydoni (sotuv ma’lumoti) ko‘rsatilsinmi. */
  showNotes: boolean
  cancelHref: string
  /** Muvaffaqiyatli bo‘lsa — resolve, xato bo‘lsa — AppError bilan reject. */
  onSubmit: (input: CreateCenterInput) => Promise<unknown>
}

export function CenterForm({ mode, defaultValues, cities, showNotes, cancelHref, onSubmit }: CenterFormProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const schema = useMemo(() => createCenterFormSchema(t), [t])
  const form = useForm<CenterFormValues>({ resolver: zodResolver(schema), defaultValues })
  const { isSubmitting } = form.formState
  // Noyob ID'lar: Next.js tark etilgan sahifani yashirib saqlaydi (React Activity) —
  // bir vaqtda ikki forma DOM'da bo‘lishi mumkin, label boshqa formaga bog‘lanib qolmasligi kerak.
  const idPrefix = useId()

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit(formValuesToInput(values))
      // Yaratish formasi yashirin saqlanib qoladi — keyingi safar bo‘sh ochilishi uchun tozalanadi.
      if (mode === "create") form.reset(defaultValues)
    } catch (error) {
      const fieldErrors = isAppError(error) ? error.fieldErrors : undefined
      if (fieldErrors) {
        for (const [path, code] of Object.entries(fieldErrors)) {
          const field = SERVER_FIELD_MAP[path]
          const key = SERVER_CODE_MESSAGE[code as keyof typeof SERVER_CODE_MESSAGE] ?? "centers.validation.required"
          if (field) form.setError(field, { message: t(key) })
        }
      }
      toast.error(errorMessage(error))
    }
  })

  const applyPreset = (months: number) => {
    const start = form.getValues("startDate") || dateKey(new Date())
    if (!form.getValues("startDate")) form.setValue("startDate", start, { shouldValidate: true })
    form.setValue("endDate", addMonthsToDateKey(start, months), { shouldValidate: true, shouldDirty: true })
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("centers.form.sections.main")}</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <TextField idPrefix={idPrefix} control={form.control} name="name" label={t("centers.form.name")} placeholder={t("centers.form.namePlaceholder")} autoFocus={mode === "create"} />
            <TextField
              idPrefix={idPrefix}
              control={form.control}
              name="city"
              label={t("centers.form.city")}
              placeholder={t("centers.form.cityPlaceholder")}
              list={`${idPrefix}-cities`}
            />
            <datalist id={`${idPrefix}-cities`}>
              {cities.map((city) => (
                <option key={city} value={city} />
              ))}
            </datalist>
            <TextField
              idPrefix={idPrefix}
              control={form.control}
              name="website"
              label={t("centers.form.website")}
              optional={t("centers.form.optional")}
              placeholder={t("centers.form.websitePlaceholder")}
              type="url"
              className="md:col-span-2"
            />
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("centers.form.sections.contact")}</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <TextField idPrefix={idPrefix} control={form.control} name="contactName" label={t("centers.form.contactName")} placeholder={t("centers.form.contactNamePlaceholder")} autoComplete="off" />
            <TextField idPrefix={idPrefix} control={form.control} name="phone" label={t("centers.form.phone")} placeholder={t("centers.form.phonePlaceholder")} type="tel" inputMode="tel" />
            <TextField
              idPrefix={idPrefix}
              control={form.control}
              name="email"
              label={t("centers.form.email")}
              optional={t("centers.form.optional")}
              placeholder={t("centers.form.emailPlaceholder")}
              type="email"
            />
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("centers.form.sections.service")}</CardTitle>
          <CardDescription className="flex flex-wrap items-center gap-2">
            {t("centers.form.presets")}
            {PRESETS.map((preset) => (
              <Button key={preset.key} type="button" variant="outline" size="xs" onClick={() => applyPreset(preset.months)}>
                {t(`centers.form.preset.${preset.key}`)}
              </Button>
            ))}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <TextField idPrefix={idPrefix} control={form.control} name="startDate" label={t("centers.form.startDate")} type="date" />
            <TextField idPrefix={idPrefix} control={form.control} name="endDate" label={t("centers.form.endDate")} type="date" />
          </FieldGroup>
        </CardContent>
      </Card>

      {showNotes && (
        <Card>
          <CardContent>
            <Controller
              name="notes"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={`${idPrefix}-notes`}>
                    {t("centers.form.notes")}
                    <span className="font-normal text-muted-foreground">({t("centers.form.optional")})</span>
                  </FieldLabel>
                  <Textarea
                    {...field}
                    id={`${idPrefix}-notes`}
                    rows={3}
                    placeholder={t("centers.form.notesPlaceholder")}
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button asChild variant="outline" disabled={isSubmitting}>
          <Link href={cancelHref}>{t("centers.form.cancel")}</Link>
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Spinner />}
          {isSubmitting
            ? t("centers.form.saving")
            : mode === "create"
              ? t("centers.form.submitCreate")
              : t("centers.form.submitEdit")}
        </Button>
      </div>
    </form>
  )
}

interface TextFieldProps extends Omit<React.ComponentProps<typeof Input>, "name" | "id"> {
  idPrefix: string
  control: Control<CenterFormValues>
  name: FieldPath<CenterFormValues>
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
