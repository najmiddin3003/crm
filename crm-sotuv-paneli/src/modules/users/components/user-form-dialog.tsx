"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { InfoIcon } from "lucide-react"
import { useId, useMemo } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { ROLES, type Role } from "@/config/rbac"
import { useT } from "@/i18n/client"
import { isAppError } from "@/services/core/errors"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { cn } from "@/shared/lib/utils"
import { Alert, AlertDescription } from "@/shared/ui/alert"
import { Button } from "@/shared/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/shared/ui/field"
import { Input } from "@/shared/ui/input"
import { Spinner } from "@/shared/ui/spinner"

import { useCreateUser, useUpdateUser } from "../hooks/use-users"
import { createUserFormSchema, EMPTY_USER_FORM, userFormToInput, userToFormValues, type UserFormValues } from "../schemas"
import type { User } from "../types"

interface UserFormDialogProps {
  /** Yo‘q bo‘lsa — yangi xodim. */
  user?: User
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Tanlash mumkin bo‘lgan rollar (huquq topshirilgan IT xodimi direktor rolini bera olmaydi). */
  roles?: readonly Role[]
  /** O‘z hisobini tahrirlayotgan bo‘lsa — rolni o‘zgartirib bo‘lmaydi. */
  isSelf?: boolean
}

/** Service xato kodlari → forma xabarlari. */
const SERVER_MESSAGES = {
  "email:duplicate": "users.validation.emailDuplicate",
  "email:invalid": "users.validation.email",
  "phone:invalid": "users.validation.phone",
  "fullName:required": "users.validation.fullName",
  "role:self": "users.validation.selfRole",
  "role:last_director": "users.validation.lastDirector",
} as const

export function UserFormDialog({ user, open, onOpenChange, roles = ROLES, isSelf = false }: UserFormDialogProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const idPrefix = useId()
  const create = useCreateUser()
  const update = useUpdateUser()
  const schema = useMemo(() => createUserFormSchema(t), [t])
  const form = useForm<UserFormValues>({
    resolver: zodResolver(schema),
    defaultValues: user ? userToFormValues(user) : EMPTY_USER_FORM,
  })
  const role = useWatch({ control: form.control, name: "role" })
  const { isSubmitting } = form.formState
  const roleChanged = !!user && role !== user.role
  const id = (name: string) => `${idPrefix}-${name}`

  const submit = form.handleSubmit(async (values) => {
    try {
      const input = userFormToInput(values)
      if (user) {
        await update.mutateAsync({ id: user._id, input })
        toast.success(t("users.form.updated"))
      } else {
        const created = await create.mutateAsync(input)
        toast.success(t("users.form.created", { name: created.fullName }))
      }
      onOpenChange(false)
    } catch (error) {
      const fieldErrors = isAppError(error) ? error.fieldErrors : undefined
      let shown = false
      for (const [field, code] of Object.entries(fieldErrors ?? {})) {
        const key = SERVER_MESSAGES[`${field}:${code}` as keyof typeof SERVER_MESSAGES]
        if (key && field in values) {
          form.setError(field as keyof UserFormValues, { message: t(key) })
          shown = true
        }
      }
      if (!shown) toast.error(errorMessage(error))
    }
  })

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{user ? t("users.form.editTitle") : t("users.form.createTitle")}</DialogTitle>
          <DialogDescription>{user ? user.fullName : t("users.form.createDescription")}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={submit} className="space-y-5">
          <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Controller
              name="fullName"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid} className="sm:col-span-2">
                  <FieldLabel htmlFor={id("fullName")}>{t("users.form.fullName")}</FieldLabel>
                  <Input
                    {...field}
                    id={id("fullName")}
                    placeholder={t("users.form.fullNamePlaceholder")}
                    autoComplete="off"
                    aria-invalid={fieldState.invalid}
                    autoFocus={!user}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
            <Controller
              name="email"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={id("email")}>{t("users.form.email")}</FieldLabel>
                  <Input
                    {...field}
                    id={id("email")}
                    type="email"
                    autoComplete="off"
                    placeholder={t("users.form.emailPlaceholder")}
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
            <Controller
              name="phone"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={id("phone")}>{t("users.form.phone")}</FieldLabel>
                  <Input
                    {...field}
                    id={id("phone")}
                    type="tel"
                    inputMode="tel"
                    placeholder={t("users.form.phonePlaceholder")}
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
          </FieldGroup>

          <Controller
            name="role"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel id={id("role")}>{t("users.form.role")}</FieldLabel>
                <div role="radiogroup" aria-labelledby={id("role")} className="grid grid-cols-1 gap-2">
                  {roles.map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={field.value === value}
                      disabled={isSelf && value !== user?.role}
                      onClick={() => field.onChange(value)}
                      className={cn(
                        "flex min-w-0 flex-col items-start rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-50",
                        field.value === value ? "border-primary bg-primary/5" : "hover:bg-accent/50"
                      )}
                    >
                      <span className="text-sm font-medium">{t(`enums.role.${value}`)}</span>
                      <span className="text-xs text-muted-foreground">{t(`users.form.roleHint.${value}`)}</span>
                    </button>
                  ))}
                </div>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />

          {roleChanged && (
            <Alert>
              <InfoIcon />
              <AlertDescription>{t("users.form.roleChangeWarning")}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              {t("users.form.cancel")}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Spinner />}
              {isSubmitting ? t("users.form.saving") : user ? t("users.form.submitEdit") : t("users.form.submitCreate")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
