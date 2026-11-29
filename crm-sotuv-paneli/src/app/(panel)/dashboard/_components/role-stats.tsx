"use client"

import {
  AlarmClockIcon,
  Building2Icon,
  CalendarClockIcon,
  TargetIcon,
  TrendingUpIcon,
  TrophyIcon,
  WalletIcon,
} from "lucide-react"

import { ROUTES } from "@/config/routes"
import { useT } from "@/i18n/client"
import { useCenterStats } from "@/modules/centers/hooks/use-centers"
import { signedPercent } from "@/modules/finance/components/finance-overview"
import { useFinanceSummary } from "@/modules/finance/hooks/use-finance"
import { percentChange } from "@/modules/finance/lib/periods"
import { useSalesStats } from "@/modules/sales/hooks/use-sales"
import { OPEN_LEAD_STAGES } from "@/modules/sales/types"
import { formatCompactMoney, formatNumber } from "@/shared/lib/number"
import { StatCard } from "@/shared/components/stat-card"

const GRID = "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
const value = (n: number | undefined) => (n === undefined ? "—" : formatNumber(n))

/** Direktor: g‘azna, bu oy tushum, markazlar va jarayondagi lidlar. */
export function DirectorStats() {
  const t = useT()
  const finance = useFinanceSummary()
  const centers = useCenterStats()
  const sales = useSalesStats()
  const openLeads = sales.data ? OPEN_LEAD_STAGES.reduce((sum, stage) => sum + sales.data.byStage[stage], 0) : undefined
  const incomeChange = finance.data ? percentChange(finance.data.monthIncome, finance.data.prevMonthIncome) : null

  return (
    <div className={GRID}>
      <StatCard
        label={t("finance.stats.balance")}
        value={finance.data ? formatCompactMoney(finance.data.balance) : "—"}
        hint={t("pages.dashboard.director.balanceHint")}
        icon={WalletIcon}
        loading={finance.isPending}
        href={ROUTES.finance}
      />
      <StatCard
        label={t("finance.stats.monthIncome")}
        value={finance.data ? formatCompactMoney(finance.data.monthIncome) : "—"}
        hint={
          incomeChange === null
            ? t("finance.stats.noPrev")
            : t("finance.stats.vsPrev", { change: signedPercent(incomeChange) })
        }
        icon={TrendingUpIcon}
        tone="info"
        loading={finance.isPending}
        href={`${ROUTES.finance}?tab=reports`}
      />
      <StatCard
        label={t("pages.dashboard.stats.totalCenters")}
        value={value(centers.data?.total)}
        hint={t("pages.dashboard.director.centersHint", {
          active: centers.data?.active ?? 0,
          expiring: centers.data?.expiringSoon ?? 0,
        })}
        icon={Building2Icon}
        loading={centers.isPending}
        href={ROUTES.centers}
      />
      <StatCard
        label={t("pages.dashboard.stats.openLeads")}
        value={value(openLeads)}
        hint={t("pages.dashboard.stats.pipelineValue", { amount: formatCompactMoney(sales.data?.pipelineValue ?? 0) })}
        icon={TargetIcon}
        tone="primary"
        loading={sales.isPending}
        href={ROUTES.sales}
      />
    </div>
  )
}

export function SalesStats() {
  const t = useT()
  const centers = useCenterStats()
  const sales = useSalesStats()
  const overdue = sales.data?.overdueActions ?? 0

  return (
    <div className={GRID}>
      <StatCard
        label={t("pages.dashboard.stats.myCenters")}
        value={value(centers.data?.total)}
        hint={t("pages.dashboard.stats.activeCenters", { count: centers.data?.active ?? 0 })}
        icon={Building2Icon}
        loading={centers.isPending}
        href={ROUTES.centers}
      />
      <StatCard
        label={t("pages.dashboard.stats.expiringSoon")}
        value={value(centers.data?.expiringSoon)}
        hint={t("pages.dashboard.stats.expiringHint")}
        icon={CalendarClockIcon}
        tone="warning"
        loading={centers.isPending}
      />
      <StatCard
        label={t("pages.dashboard.stats.wonThisMonth")}
        value={value(sales.data?.wonThisMonth)}
        hint={formatCompactMoney(sales.data?.wonAmountThisMonth ?? 0)}
        icon={TrophyIcon}
        tone="success"
        loading={sales.isPending}
        href={ROUTES.sales}
      />
      <StatCard
        label={t("pages.dashboard.stats.overdueActions")}
        value={value(sales.data?.overdueActions)}
        hint={t("pages.dashboard.stats.overdueHint")}
        icon={AlarmClockIcon}
        tone={overdue > 0 ? "danger" : "success"}
        loading={sales.isPending}
        href={ROUTES.sales}
      />
    </div>
  )
}
