"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { paths, ROUTES } from "@/config/routes"
import { useT } from "@/i18n/client"
import { cn } from "@/shared/lib/utils"

const ITEMS = [
  { key: "overview", href: ROUTES.infrastructure, exact: true },
  { key: "servers", href: paths.servers, exact: false },
  { key: "domains", href: paths.domains(), exact: false },
  { key: "tasks", href: paths.tasks, exact: false },
] as const

/** IT bo‘limi ichidagi navigatsiya (tab ko‘rinishida). */
export function InfrastructureNav() {
  const t = useT()
  const pathname = usePathname()
  return (
    <nav aria-label={t("infrastructure.title")} className="-mx-1 flex gap-1 overflow-x-auto border-b px-1">
      {ITEMS.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`)
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
            )}
          >
            {t(`infrastructure.nav.${item.key}`)}
          </Link>
        )
      })}
    </nav>
  )
}
