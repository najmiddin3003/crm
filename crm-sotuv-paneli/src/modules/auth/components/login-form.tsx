"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { BriefcaseIcon, CircleAlertIcon, EyeIcon, EyeOffIcon, ServerCogIcon, TargetIcon } from "lucide-react"
import { useSearchParams } from "next/navigation"
import { useLayoutEffect, useMemo, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { env } from "@/config/env"
import type { Role } from "@/config/rbac"
import { useT } from "@/i18n/client"
import { getErrorCode } from "@/services/core/errors"
import { DEMO_USERS } from "@/services/mock/seed/constants"
import { Alert, AlertDescription } from "@/shared/ui/alert"
import { Button } from "@/shared/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel, FieldSeparator } from "@/shared/ui/field"
import { Input } from "@/shared/ui/input"
import { Spinner } from "@/shared/ui/spinner"

import { DEMO_PASSWORD } from "../api/auth.mock"
import { useLogin } from "../hooks/use-auth"

const ROLE_ICONS: Record<Role, typeof BriefcaseIcon> = {
  director: BriefcaseIcon,
  it: ServerCogIcon,
  sales: TargetIcon,
}

/** Demo rejimda har bir roldan bitta hisob tez kirish uchun ko‘rsatiladi. */
const DEMO_ACCOUNTS = (["director", "it", "sales"] as const).map(
  (role) => DEMO_USERS.find((user) => user.role === role && user.isActive)!
)

export function LoginForm() {
  const t = useT()
  const next = useSearchParams().get("next")
  const login = useLogin()
  const [showPassword, setShowPassword] = useState(false)
  const [demoEmail, setDemoEmail] = useState<string | null>(null)

  const schema = useMemo(
    () =>
      z.object({
        email: z
          .string()
          .trim()
          .min(1, { error: t("auth.validation.emailRequired") })
          .pipe(z.email({ error: t("auth.validation.emailInvalid") })),
        password: z.string().min(1, { error: t("auth.validation.passwordRequired") }),
      }),
    [t]
  )

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  })

  // Next.js 16 (Cache Components) tark etilgan sahifani yashirib saqlab qoladi (React Activity).
  // Login sahifasi yashiringanda forma tozalanadi — parol xotirada qolmasligi uchun.
  const { reset: resetLogin } = login
  useLayoutEffect(
    () => () => {
      form.reset({ email: "", password: "" })
      setShowPassword(false)
      setDemoEmail(null)
      resetLogin()
    },
    [form, resetLogin]
  )

  const submit = (values: { email: string; password: string }) => login.mutate({ input: values, next })

  const loginAsDemo = (email: string) => {
    setDemoEmail(email)
    form.reset({ email, password: DEMO_PASSWORD })
    submit({ email, password: DEMO_PASSWORD })
  }

  const errorMessage = (() => {
    if (!login.error) return null
    const code = getErrorCode(login.error)
    if (code === "unauthorized") return t("auth.errors.invalidCredentials")
    if (code === "forbidden") return t("auth.errors.blocked")
    return t(`errors.${code}`)
  })()

  const isBusy = login.isPending || login.isSuccess

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{t("auth.login.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("auth.login.subtitle")}</p>
      </div>

      {errorMessage && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <form
        noValidate
        onSubmit={form.handleSubmit((values) => {
          setDemoEmail(null)
          submit(values)
        })}
      >
        <FieldGroup>
          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="login-email">{t("auth.login.email")}</FieldLabel>
                <Input
                  {...field}
                  id="login-email"
                  type="email"
                  inputMode="email"
                  autoComplete="username"
                  placeholder={t("auth.login.emailPlaceholder")}
                  aria-invalid={fieldState.invalid}
                  disabled={isBusy}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <Controller
            name="password"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="login-password">{t("auth.login.password")}</FieldLabel>
                <div className="relative">
                  <Input
                    {...field}
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    className="pr-10"
                    aria-invalid={fieldState.invalid}
                    disabled={isBusy}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={t(showPassword ? "auth.login.hidePassword" : "auth.login.showPassword")}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                  </Button>
                </div>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <Button type="submit" className="w-full" disabled={isBusy}>
            {isBusy && !demoEmail && <Spinner />}
            {isBusy && !demoEmail ? t("auth.login.submitting") : t("auth.login.submit")}
          </Button>
        </FieldGroup>
      </form>

      {env.dataSource === "mock" && (
        <div className="space-y-4">
          {/* my-0: komponentning manfiy chekkasi pastdagi matn bilan ustma-ust tushmasligi uchun */}
          <FieldSeparator className="my-0">{t("auth.demo.title")}</FieldSeparator>
          <p className="text-center text-xs text-muted-foreground">
            {t("auth.demo.description", { password: DEMO_PASSWORD })}
          </p>
          <div className="grid grid-cols-1 gap-2">
            {DEMO_ACCOUNTS.map((account) => {
              const Icon = ROLE_ICONS[account.role]
              const isLoading = isBusy && demoEmail === account.email
              return (
                <Button
                  key={account._id}
                  type="button"
                  variant="outline"
                  className="h-auto justify-start gap-3 px-3 py-2.5 text-left"
                  disabled={isBusy}
                  onClick={() => loginAsDemo(account.email)}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                    {isLoading ? <Spinner /> : <Icon />}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="text-sm font-medium">{t(`enums.role.${account.role}`)}</span>
                    <span className="truncate font-mono text-xs font-normal text-muted-foreground">
                      {account.email}
                    </span>
                  </span>
                </Button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

/** useSearchParams Suspense ichida bo‘lishi kerak — shu vaqtda ko‘rinadigan skelet. */
export function LoginFormSkeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="space-y-2">
        <div className="h-8 w-48 rounded-md bg-muted" />
        <div className="h-4 w-full rounded-md bg-muted" />
      </div>
      <div className="space-y-4">
        <div className="h-9 rounded-md bg-muted" />
        <div className="h-9 rounded-md bg-muted" />
        <div className="h-9 rounded-md bg-muted" />
      </div>
    </div>
  )
}
