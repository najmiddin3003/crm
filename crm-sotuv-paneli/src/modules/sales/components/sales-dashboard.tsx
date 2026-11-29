"use client"

import { ArrowRightIcon, CalendarCheck2Icon, CalendarClockIcon, CalendarX2Icon } from "lucide-react"
import Link from "next/link"

import { paths, ROUTES } from "@/config/routes"
import { useT } from "@/i18n/client"
import { useCenters } from "@/modules/centers/hooks/use-centers"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { calendarDaysUntil, dateKey, formatDate, formatRelativeDays, fromDateKey } from "@/shared/lib/datetime"
import { formatCompactMoney, formatNumber, formatPercent } from "@/shared/lib/number"
import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card"
import { Skeleton } from "@/shared/ui/skeleton"

import { useLeads, useSalesStats } from "../hooks/use-sales"
import type { LeadStage } from "../types"
import { LeadStageBadge } from "./lead-stage-badge"

/** Bugun kun oxiri (Toshkent) — kun davomida o‘zgarmaydi, so‘rov kaliti barqaror. */
const endOfToday = () => fromDateKey(dateKey(new Date()), true)

/** Voronkada ko‘rsatiladigan bosqichlar ("Rad etildi" — alohida matn). */
const FUNNEL_STAGES: readonly LeadStage[] = ["new", "contacted", "demo", "negotiation", "won"]

function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  )
}

/** Keyingi qadami bugun yoki muddati o‘tgan lidlar — menejerning kunlik ish ro‘yxati. */
function TodayActions() {
  const t = useT()
  const { data, isPending, isError, error, refetch } = useLeads({
    nextActionBefore: endOfToday(),
    sortBy: "nextActionDueAt",
    sortOrder: "asc",
    pageSize: 8,
  })

  return (
    <Card className="min-w-0 lg:col-span-2">
      <CardHeader>
        <CardTitle>{t("sales.dashboard.actionsTitle")}</CardTitle>
        <CardDescription>{t("sales.dashboard.actionsDescription")}</CardDescription>
        <CardAction>
          <Button asChild variant="ghost" size="sm">
            <Link href={ROUTES.sales}>
              {t("sales.dashboard.openBoard")}
              <ArrowRightIcon />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : isPending ? (
          <ListSkeleton />
        ) : data.items.length === 0 ? (
          <EmptyState icon={CalendarCheck2Icon} title={t("sales.dashboard.actionsEmpty")} />
        ) : (
          <ul className="-mx-2 divide-y">
            {data.items.map((lead) => {
              const overdue = lead.nextAction ? calendarDaysUntil(lead.nextAction.dueAt) < 0 : false
              return (
                <li key={lead._id}>
                  <Link
                    href={paths.lead(lead._id)}
                    className="flex min-w-0 items-center gap-3 rounded-lg px-2 py-3 hover:bg-accent/50 focus-visible:outline-2"
                  >
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-full",
                        overdue ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
                      )}
                    >
                      {overdue ? <CalendarX2Icon className="size-4" aria-hidden /> : <CalendarClockIcon className="size-4" aria-hidden />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{lead.centerName}</span>
                      <span className="block truncate text-xs text-muted-foreground">{lead.nextAction?.text}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className={cn("text-xs", overdue ? "font-medium text-destructive" : "text-muted-foreground")}>
                        {lead.nextAction && formatRelativeDays(lead.nextAction.dueAt)}
                      </span>
                      <span className="hidden sm:block">
                        <LeadStageBadge stage={lead.stage} />
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

/** Voronka: bitta rang (miqdor), har bir bosqich yonida aniq son — rangga bog‘liq emas. */
function SalesFunnel() {
  const t = useT()
  const { data, isPending, isError, error, refetch } = useSalesStats()
  const max = data ? Math.max(1, ...FUNNEL_STAGES.map((stage) => data.byStage[stage])) : 1

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{t("sales.dashboard.funnelTitle")}</CardTitle>
        <CardDescription>{t("sales.dashboard.funnelDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        {isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : isPending ? (
          <ListSkeleton rows={5} />
        ) : (
          <div className="space-y-4">
            <ul className="space-y-3">
              {FUNNEL_STAGES.map((stage) => {
                const count = data.byStage[stage]
                return (
                  <li key={stage} aria-label={t("sales.dashboard.stageCount", { stage: t(`enums.leadStage.${stage}`), count })}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-sm" aria-hidden>
                      <span className="text-muted-foreground">{t(`enums.leadStage.${stage}`)}</span>
                      <span className="font-medium tabular-nums">{formatNumber(count)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted" aria-hidden>
                      <div
                        className="h-full rounded-full bg-primary transition-[width]"
                        style={{ width: `${count === 0 ? 0 : Math.max(4, (count / max) * 100)}%` }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
            <div className="space-y-1 border-t pt-3 text-sm text-muted-foreground">
              <p>{t("sales.dashboard.lost", { count: data.byStage.lost })}</p>
              <p>{t("sales.dashboard.conversion", { rate: formatPercent(data.conversionRate, 1) })}</p>
              <p>{t("sales.dashboard.pipeline", { amount: formatCompactMoney(data.pipelineValue) })}</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

/** Menejerning xizmat muddati 30 kun ichida tugaydigan markazlari — uzaytirish uchun. */
function ExpiringCenters() {
  const t = useT()
  const { data, isPending, isError, error, refetch } = useCenters({
    serviceState: "expiring",
    sortBy: "serviceEndDate",
    sortOrder: "asc",
    pageSize: 5,
  })

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{t("sales.dashboard.expiringTitle")}</CardTitle>
        <CardDescription>{t("sales.dashboard.expiringDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        {isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : isPending ? (
          <ListSkeleton rows={3} />
        ) : data.items.length === 0 ? (
          <EmptyState icon={CalendarCheck2Icon} title={t("sales.dashboard.expiringEmpty")} />
        ) : (
          <ul className="-mx-2 grid grid-cols-1 gap-1 md:grid-cols-2 xl:grid-cols-3">
            {data.items.map((center) => (
              <li key={center._id} className="min-w-0">
                <Link
                  href={paths.center(center._id)}
                  className="flex min-w-0 items-center justify-between gap-3 rounded-lg px-2 py-3 hover:bg-accent/50 focus-visible:outline-2"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{center.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {center.city} · {formatDate(center.service.endDate, "short")}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-medium text-warning">
                    {formatRelativeDays(center.service.endDate)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

/** Sotuv menejeri dashboardining asosiy qismi (statistikadan keyin). */
export function SalesDashboard() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <TodayActions />
        <SalesFunnel />
      </div>
      <ExpiringCenters />
    </div>
  )
}
