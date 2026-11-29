"use client"

import { ArrowRightIcon, ChartColumnIcon, LandmarkIcon, TableIcon, TrendingDownIcon, TrendingUpIcon, WalletIcon } from "lucide-react"
import { useMemo, useState } from "react"

import { useT } from "@/i18n/client"
import { ErrorState } from "@/shared/components/error-state"
import { StatCard } from "@/shared/components/stat-card"
import { formatDate } from "@/shared/lib/datetime"
import { formatCompactMoney, formatPercent } from "@/shared/lib/number"
import { Button } from "@/shared/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select"
import { Skeleton } from "@/shared/ui/skeleton"

import { useFinanceSummary, useMonthlyFinance, useTransactions } from "../hooks/use-finance"
import { periodRange, percentChange, profitMargin, type FinancePeriod } from "../lib/periods"
import { CategoryBreakdown } from "./category-breakdown"
import { TransactionAmount } from "./finance-badges"
import { FinanceChart } from "./finance-chart"

const BREAKDOWN_PERIODS: FinancePeriod[] = ["thisMonth", "lastMonth", "last3Months", "thisYear"]

/** "+12,5%" / "−3%" — ishora bilan. */
export function signedPercent(value: number) {
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${formatPercent(Math.abs(value), 1)}`
}

/** G‘azna ko‘rsatkichlari: qoldiq, bu oy tushum / chiqim / sof foyda. */
export function FinanceStats() {
  const t = useT()
  const { data, isPending, isError, error, refetch } = useFinanceSummary()
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} className="rounded-xl border" />

  const change = (current: number, previous: number) => {
    const value = percentChange(current, previous)
    return value === null ? t("finance.stats.noPrev") : t("finance.stats.vsPrev", { change: signedPercent(value) })
  }
  const margin = data ? profitMargin(data.monthIncome, data.monthExpense) : null

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label={t("finance.stats.balance")}
        value={data ? formatCompactMoney(data.balance) : "—"}
        hint={t("finance.stats.balanceHint")}
        icon={WalletIcon}
        loading={isPending}
      />
      <StatCard
        label={t("finance.stats.monthIncome")}
        value={data ? formatCompactMoney(data.monthIncome) : "—"}
        hint={data ? change(data.monthIncome, data.prevMonthIncome) : undefined}
        icon={TrendingUpIcon}
        tone="info"
        loading={isPending}
      />
      <StatCard
        label={t("finance.stats.monthExpense")}
        value={data ? formatCompactMoney(data.monthExpense) : "—"}
        hint={data ? change(data.monthExpense, data.prevMonthExpense) : undefined}
        icon={TrendingDownIcon}
        tone="warning"
        loading={isPending}
      />
      <StatCard
        label={t("finance.stats.monthProfit")}
        value={data ? formatCompactMoney(data.monthProfit) : "—"}
        hint={margin === null ? undefined : t("finance.stats.margin", { rate: formatPercent(margin, 1) })}
        icon={LandmarkIcon}
        tone={data && data.monthProfit < 0 ? "danger" : "success"}
        loading={isPending}
      />
    </div>
  )
}

/** Oylar bo‘yicha kirim/chiqim grafigi (jadval ko‘rinishiga o‘tish bilan). */
export function FinanceChartCard({ months = 12, className }: { months?: number; className?: string }) {
  const t = useT()
  const [showTable, setShowTable] = useState(false)
  const { data, isPending, isError, error, refetch, isFetching } = useMonthlyFinance(months)

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t("finance.chart.title")}</CardTitle>
        <CardDescription>{t("finance.chart.description", { count: months })}</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" onClick={() => setShowTable((value) => !value)} aria-pressed={showTable}>
            {showTable ? <ChartColumnIcon /> : <TableIcon />}
            {showTable ? t("finance.chart.showChart") : t("finance.chart.showTable")}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : isPending ? (
          <Skeleton className="h-80" />
        ) : (
          <FinanceChart points={data} showTable={showTable} refreshing={isFetching} />
        )}
      </CardContent>
    </Card>
  )
}

/** Umumiy: ko‘rsatkichlar, 12 oylik grafik, toifalar va so‘nggi yozuvlar. */
export function FinanceOverview({ onShowAll }: { onShowAll: () => void }) {
  const t = useT()
  const [period, setPeriod] = useState<FinancePeriod>("thisMonth")
  const range = useMemo(() => periodRange(period)!, [period])
  const recent = useTransactions({ pageSize: 6, sortBy: "date", sortOrder: "desc" })

  return (
    <div className="space-y-6">
      <FinanceStats />
      <FinanceChartCard />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <Card className="min-w-0 xl:col-span-3">
          <CardHeader>
            <CardTitle>{t("finance.breakdown.title")}</CardTitle>
            <CardDescription>{t("finance.breakdown.description", { period: t(`finance.periods.${period}`) })}</CardDescription>
            <CardAction>
              <Select value={period} onValueChange={(value) => setPeriod(value as FinancePeriod)}>
                <SelectTrigger size="sm" aria-label={t("finance.filters.period")} className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  {BREAKDOWN_PERIODS.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(`finance.periods.${value}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardAction>
          </CardHeader>
          <CardContent>
            <CategoryBreakdown range={range} />
          </CardContent>
        </Card>

        <Card className="min-w-0 xl:col-span-2">
          <CardHeader>
            <CardTitle>{t("finance.recent.title")}</CardTitle>
            <CardAction>
              <Button variant="ghost" size="sm" onClick={onShowAll}>
                {t("finance.recent.all")}
                <ArrowRightIcon />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {recent.isError ? (
              <ErrorState error={recent.error} onRetry={() => void recent.refetch()} />
            ) : recent.isPending ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} className="h-10" />
                ))}
              </div>
            ) : (
              <ul className="divide-y">
                {recent.data.items.map((item) => (
                  <li key={item._id} className="flex min-w-0 items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{item.description}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatDate(item.date, "short")} · {t(`enums.transactionCategory.${item.category}`)}
                        {item.status === "cancelled" && ` · ${t("finance.status.cancelled")}`}
                      </p>
                    </div>
                    <TransactionAmount
                      type={item.type}
                      amount={item.amount}
                      cancelled={item.status === "cancelled"}
                      className="text-sm"
                    />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
