"use client"

import { CalendarClockIcon, CircleCheckIcon, ServerCrashIcon, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo } from "react"

import { paths, ROUTES } from "@/config/routes"
import { useT } from "@/i18n/client"
import { CrmStatusBadge } from "@/modules/centers/components/center-badges"
import { useCenters } from "@/modules/centers/hooks/use-centers"
import type { Center } from "@/modules/centers/types"
import { FinanceChartCard } from "@/modules/finance/components/finance-overview"
import { useManagerSalesStats } from "@/modules/sales/hooks/use-sales"
import type { ManagerSalesStats } from "@/modules/sales/types"
import { DataTable, type DataTableColumn } from "@/shared/components/data-table"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { formatDate, formatRelativeDays } from "@/shared/lib/datetime"
import { formatCompactMoney, formatNumber, formatPercent } from "@/shared/lib/number"
import { cn } from "@/shared/lib/utils"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card"
import { Skeleton } from "@/shared/ui/skeleton"

import { RecentCenters } from "./recent-centers"

interface AttentionGroupProps {
  title: string
  icon: LucideIcon
  centers: Center[]
  render: (center: Center) => React.ReactNode
}

function AttentionGroup({ title, icon: Icon, centers, render }: AttentionGroupProps) {
  if (centers.length === 0) return null
  return (
    <section className="space-y-1">
      <h3 className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        <Icon className="size-3.5" aria-hidden />
        {title}
      </h3>
      <ul className="-mx-2">
        {centers.map((center) => (
          <li key={center._id}>
            <Link
              href={paths.center(center._id)}
              className="flex min-w-0 items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-accent/50 focus-visible:outline-2"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{center.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{center.city}</span>
              </span>
              <span className="shrink-0">{render(center)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Muddati tugayotgan va CRM'i ishlamayotgan markazlar — direktor e’tibori uchun. */
function AttentionCard({ className }: { className?: string }) {
  const t = useT()
  const expiring = useCenters({ serviceState: "expiring", sortBy: "serviceEndDate", sortOrder: "asc", pageSize: 5 })
  const crmDown = useCenters({ crmStatus: "offline", status: "active", pageSize: 5 })
  const isPending = expiring.isPending || crmDown.isPending
  const error = expiring.error ?? crmDown.error
  const empty = !isPending && !expiring.data?.items.length && !crmDown.data?.items.length

  return (
    <Card className={cn("min-w-0", className)}>
      <CardHeader>
        <CardTitle>{t("pages.dashboard.director.attentionTitle")}</CardTitle>
        <CardDescription>{t("pages.dashboard.director.attentionDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {error ? (
          <ErrorState
            error={error}
            onRetry={() => {
              void expiring.refetch()
              void crmDown.refetch()
            }}
          />
        ) : isPending ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : empty ? (
          <EmptyState icon={CircleCheckIcon} title={t("pages.dashboard.director.attentionEmpty")} />
        ) : (
          <>
            <AttentionGroup
              title={t("pages.dashboard.director.crmDownGroup")}
              icon={ServerCrashIcon}
              centers={crmDown.data?.items ?? []}
              render={(center) => (center.technical ? <CrmStatusBadge status={center.technical.crmStatus} /> : null)}
            />
            <AttentionGroup
              title={t("pages.dashboard.director.expiringGroup")}
              icon={CalendarClockIcon}
              centers={expiring.data?.items ?? []}
              render={(center) => (
                <span className="flex flex-col items-end text-xs">
                  <span className="font-medium text-warning">{formatRelativeDays(center.service.endDate)}</span>
                  <span className="text-muted-foreground tabular-nums">{formatDate(center.service.endDate, "short")}</span>
                </span>
              )}
            />
          </>
        )}
      </CardContent>
    </Card>
  )
}

/** Menejerlar natijalari: qator bosilsa — shu menejerning lidlar doskasi. */
function ManagersCard() {
  const t = useT()
  const router = useRouter()
  const { data, isPending, isError, error, refetch } = useManagerSalesStats()

  const columns = useMemo<DataTableColumn<ManagerSalesStats>[]>(
    () => [
      {
        id: "manager",
        header: t("pages.dashboard.director.columns.manager"),
        cell: (row) => <span className="font-medium whitespace-nowrap">{row.managerName}</span>,
      },
      {
        id: "won",
        header: t("pages.dashboard.director.columns.won"),
        align: "right",
        cell: (row) => (
          <span className="whitespace-nowrap tabular-nums">
            {formatNumber(row.wonThisMonth)}
            <span className="ml-1.5 text-xs text-muted-foreground">{formatCompactMoney(row.wonAmountThisMonth)}</span>
          </span>
        ),
      },
      {
        id: "openLeads",
        header: t("pages.dashboard.director.columns.openLeads"),
        align: "right",
        hideBelow: "sm",
        cell: (row) => <span className="tabular-nums">{formatNumber(row.openLeads)}</span>,
      },
      {
        id: "pipeline",
        header: t("pages.dashboard.director.columns.pipeline"),
        align: "right",
        hideBelow: "md",
        cell: (row) => <span className="whitespace-nowrap tabular-nums">{formatCompactMoney(row.pipelineValue)}</span>,
      },
      {
        id: "conversion",
        header: t("pages.dashboard.director.columns.conversion"),
        align: "right",
        hideBelow: "lg",
        cell: (row) => <span className="tabular-nums">{formatPercent(row.conversionRate, 1)}</span>,
      },
      {
        id: "overdue",
        header: t("pages.dashboard.director.columns.overdue"),
        align: "right",
        hideBelow: "lg",
        cell: (row) => (
          <span className={cn("tabular-nums", row.overdueActions > 0 && "font-medium text-destructive")}>
            {formatNumber(row.overdueActions)}
          </span>
        ),
      },
    ],
    [t]
  )

  return (
    <section aria-labelledby="managers-title" className="space-y-4">
      <div>
        <h2 id="managers-title" className="text-lg font-semibold">
          {t("pages.dashboard.director.managersTitle")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("pages.dashboard.director.managersDescription")}</p>
      </div>
      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} className="rounded-xl border" />
      ) : (
        <DataTable
          columns={columns}
          rows={data}
          getRowId={(row) => row.managerId}
          loading={isPending}
          skeletonRows={3}
          onRowClick={(row) => router.push(`${ROUTES.sales}?manager=${row.managerId}`)}
          rowLabel={(row) => row.managerName}
          empty={<EmptyState icon={CircleCheckIcon} title={t("pages.dashboard.director.managersEmpty")} />}
        />
      )}
    </section>
  )
}

/** Direktor bosh sahifasining asosiy qismi (ko‘rsatkichlardan keyin). */
export function DirectorDashboard() {
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <FinanceChartCard months={6} className="min-w-0 xl:col-span-2" />
        <AttentionCard />
      </div>
      <ManagersCard />
      <RecentCenters />
    </div>
  )
}
