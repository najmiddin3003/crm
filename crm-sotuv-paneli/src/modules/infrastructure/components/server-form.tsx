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
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/shared/ui/field"
import { Input } from "@/shared/ui/input"
import { Spinner } from "@/shared/ui/spinner"
import { Textarea } from "@/shared/ui/textarea"

import { createServerFormSchema, serverFormToInput, type ServerFormValues } from "../schemas"
import type { ServerInput } from "../types"

const PROVIDERS = ["Hetzner", "DigitalOcean", "Contabo", "Mahalliy DC"]
const SERVER_FIELDS: Record<string, keyof ServerFormValues> = {
  name: "name",
  provider: "provider",
  location: "location",
  ipAddress: "ipAddress",
  os: "os",
  specs: "cpuCores",
}

interface ServerFormProps {
  mode: "create" | "edit"
  defaultValues: ServerFormValues
  cancelHref: string
  onSubmit: (input: ServerInput) => Promise<unknown>
}

export function ServerForm({ mode, defaultValues, cancelHref, onSubmit }: ServerFormProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const idPrefix = useId()
  const schema = useMemo(() => createServerFormSchema(t), [t])
  const form = useForm<ServerFormValues>({ resolver: zodResolver(schema), defaultValues })
  const { isSubmitting } = form.formState

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit(serverFormToInput(values))
      if (mode === "create") form.reset(defaultValues)
    } catch (error) {
      const fieldErrors = isAppError(error) ? error.fieldErrors : undefined
      for (const [path, code] of Object.entries(fieldErrors ?? {})) {
        const field = SERVER_FIELDS[path]
        if (!field) continue
        form.setError(field, {
          message: code === "duplicate" ? t("infrastructure.serverForm.duplicateName") : t("infrastructure.validation.required"),
        })
      }
      toast.error(errorMessage(error))
    }
  })

  const field = (
    name: FieldPath<ServerFormValues>,
    label: string,
    props: Omit<React.ComponentProps<typeof Input>, "name" | "id"> = {},
    hint?: string
  ) => (
    <TextField idPrefix={idPrefix} control={form.control} name={name} label={label} hint={hint} {...props} />
  )

  return (
    <form noValidate onSubmit={submit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("infrastructure.serverForm.sections.main")}</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {field(
              "name",
              t("infrastructure.serverForm.name"),
              { placeholder: t("infrastructure.serverForm.namePlaceholder"), className: "font-mono", autoComplete: "off", spellCheck: false },
              t("infrastructure.serverForm.nameHint")
            )}
            {field("ipAddress", t("infrastructure.serverForm.ipAddress"), {
              placeholder: t("infrastructure.serverForm.ipPlaceholder"),
              className: "font-mono",
              inputMode: "decimal",
              autoComplete: "off",
            })}
            {field("provider", t("infrastructure.serverForm.provider"), {
              placeholder: t("infrastructure.serverForm.providerPlaceholder"),
              list: `${idPrefix}-providers`,
            })}
            <datalist id={`${idPrefix}-providers`}>
              {PROVIDERS.map((provider) => (
                <option key={provider} value={provider} />
              ))}
            </datalist>
            {field("location", t("infrastructure.serverForm.location"), {
              placeholder: t("infrastructure.serverForm.locationPlaceholder"),
            })}
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("infrastructure.serverForm.sections.specs")}</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid grid-cols-1 gap-5 md:grid-cols-4">
            {field("os", t("infrastructure.serverForm.os"), { placeholder: t("infrastructure.serverForm.osPlaceholder") })}
            {field("cpuCores", t("infrastructure.serverForm.cpuCores"), { type: "number", min: 1, inputMode: "numeric" })}
            {field("ramGb", t("infrastructure.serverForm.ramGb"), { type: "number", min: 1, inputMode: "numeric" })}
            {field("diskGb", t("infrastructure.serverForm.diskGb"), { type: "number", min: 10, inputMode: "numeric" })}
          </FieldGroup>
          <Controller
            name="notes"
            control={form.control}
            render={({ field: notes, fieldState }) => (
              <Field data-invalid={fieldState.invalid} className="mt-5">
                <FieldLabel htmlFor={`${idPrefix}-notes`}>
                  {t("infrastructure.serverForm.notes")}
                  <span className="font-normal text-muted-foreground">({t("infrastructure.serverForm.optional")})</span>
                </FieldLabel>
                <Textarea
                  {...notes}
                  id={`${idPrefix}-notes`}
                  rows={2}
                  placeholder={t("infrastructure.serverForm.notesPlaceholder")}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button asChild variant="outline" disabled={isSubmitting}>
          <Link href={cancelHref}>{t("infrastructure.serverForm.cancel")}</Link>
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Spinner />}
          {isSubmitting
            ? t("infrastructure.serverForm.saving")
            : mode === "create"
              ? t("infrastructure.serverForm.submitCreate")
              : t("infrastructure.serverForm.submitEdit")}
        </Button>
      </div>
    </form>
  )
}

interface TextFieldProps extends Omit<React.ComponentProps<typeof Input>, "name" | "id"> {
  idPrefix: string
  control: Control<ServerFormValues>
  name: FieldPath<ServerFormValues>
  label: string
  hint?: string
}

function TextField({ idPrefix, control, name, label, hint, ...inputProps }: TextFieldProps) {
  const id = `${idPrefix}-${name}`
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Input {...inputProps} {...field} id={id} aria-invalid={fieldState.invalid} />
          {hint && !fieldState.invalid && <FieldDescription>{hint}</FieldDescription>}
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  )
}
