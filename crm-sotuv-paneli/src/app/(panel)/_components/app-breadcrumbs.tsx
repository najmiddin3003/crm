"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Fragment } from "react"

import { NAV_ITEMS } from "@/config/navigation"
import { useT } from "@/i18n/client"
import { useBreadcrumbLabels } from "@/shared/components/breadcrumb-labels"
import { cn } from "@/shared/lib/utils"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/shared/ui/breadcrumb"

/** Bo‘lim ichidagi doimiy sahifalar nomi. */
const SEGMENT_LABELS = {
  servers: "shell.breadcrumb.segments.servers",
  domains: "shell.breadcrumb.segments.domains",
  tasks: "shell.breadcrumb.segments.tasks",
  leads: "shell.breadcrumb.segments.leads",
} as const

/**
 * Sahifa yo‘li URL'dan hisoblanadi: birinchi qism — menyu bo‘limi,
 * dinamik qismlar (ID) — sahifa `useBreadcrumbLabel()` orqali bergan nom.
 */
export function AppBreadcrumbs() {
  const t = useT()
  const pathname = usePathname()
  const labels = useBreadcrumbLabels()
  const segments = pathname.split("/").filter(Boolean)

  const crumbs = segments.map((segment, index) => {
    const href = `/${segments.slice(0, index + 1).join("/")}`
    const navItem = index === 0 ? NAV_ITEMS.find((item) => item.href === href) : undefined
    const label = navItem
      ? t(navItem.labelKey)
      : segment === "new"
        ? t("shell.breadcrumb.new")
        : segment === "edit"
          ? t("shell.breadcrumb.edit")
          : segment in SEGMENT_LABELS
            ? t(SEGMENT_LABELS[segment as keyof typeof SEGMENT_LABELS])
            : (labels.get(segment) ?? t("shell.breadcrumb.details"))
    return { href, label }
  })

  return (
    <Breadcrumb aria-label={t("common.a11y.breadcrumb")} className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1
          return (
            <Fragment key={crumb.href}>
              {index > 0 && <BreadcrumbSeparator className="hidden md:block" />}
              <BreadcrumbItem className={cn("min-w-0", !isLast && "hidden md:inline-flex")}>
                {isLast ? (
                  <BreadcrumbPage className="truncate">{crumb.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link href={crumb.href}>{crumb.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
