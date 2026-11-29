import { ActivityIcon, Building2Icon, CheckIcon, LineChartIcon, ShieldCheckIcon } from "lucide-react"
import type { Metadata } from "next"
import { Suspense } from "react"

import { getT } from "@/i18n"
import { LoginForm, LoginFormSkeleton } from "@/modules/auth/components/login-form"
import { AppLogo } from "@/shared/components/app-logo"
import { ThemeToggle } from "@/shared/components/theme-toggle"

const t = getT()

export const metadata: Metadata = {
  title: t("auth.login.title"),
}

const FEATURES = [
  { icon: Building2Icon, key: "centers" },
  { icon: ActivityIcon, key: "monitoring" },
  { icon: LineChartIcon, key: "sales" },
] as const

export default function LoginPage() {
  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* Brend paneli — faqat katta ekranda */}
      <aside className="relative hidden overflow-hidden bg-primary p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 -right-32 size-96 rounded-full bg-white/10 blur-3xl"
        />
        <AppLogo inverted className="relative" />

        <div className="relative max-w-md space-y-6">
          <h2 className="text-3xl leading-tight font-semibold tracking-tight text-balance xl:text-4xl">
            {t("auth.brand.headline")}
          </h2>
          <p className="text-base text-pretty text-primary-foreground/80">{t("auth.brand.description")}</p>
          <ul className="space-y-3">
            {FEATURES.map(({ icon: Icon, key }) => (
              <li key={key} className="flex items-center gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="text-sm">{t(`auth.brand.features.${key}`)}</span>
                <CheckIcon className="ml-auto size-4 text-primary-foreground/60" aria-hidden />
              </li>
            ))}
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-sm text-primary-foreground/70">
          <ShieldCheckIcon className="size-4" aria-hidden />
          {t("auth.brand.footer")}
        </p>
      </aside>

      {/* Forma */}
      <main className="flex flex-col p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <AppLogo className="lg:invisible" />
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <Suspense fallback={<LoginFormSkeleton />}>
              <LoginForm />
            </Suspense>
          </div>
        </div>
      </main>
    </div>
  )
}
