"use client"

import { DownloadIcon } from "lucide-react"
import { useMemo } from "react"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { ErrorState } from "@/shared/components/error-state"
import { useQueryState } from "@/shared/hooks/use-query-state"
import { formatMonthKey, monthRange } from "@/shared/lib/datetime"
import { formatMoney, formatPercent } from "@/shared/lib/number"
import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select"
import { Skeleton } from "@/shared/ui/skeleton"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/shared/ui/table"

import { useMonthlyFinance } from "../hooks/use-finance"
import { exportMonthlyReportCsv } from "../lib/export-finance"
import { profitMargin } from "../lib/periods"
import { CategoryBreakdown } from "./category-breakdown"

const MONTH_OPTIONS = [3, 6, 12, 24] as const
const DEFAULT_MONTHS = 12

function Money({ value, className }: { value: number; className?: string }) {
  return <span className={cn("whitespace-nowrap tabular-nums", value < 0 && "text-destructive", className)}>{formatMoney(value)}</span>
}

function Margin({ income, expense }: { income: number; expense: number }) {
  const value = profitMargin(income, expense)
  return (
    <span className={cn("tabular-nums", value !== null && value < 0 && "text-destructive")}>
      {value === null ? "—" : formatPercent(value, 1)}
    </span>
  )
}

/** Oylik hisobot: kirim, chiqim, sof foyda, rentabellik + toifalar. Davr URL'da (`?months=`). */
export function FinanceReports() {
  const t = useT()
  const { get, set } = useQueryState()
  const months = MONTH_OPTIONS.find((value) => String(value) === get("months")) ?? DEFAULT_MONTHS
  const { data, isPending, isError, error, refetch, isFetching } = useMonthlyFinance(months)

  const totals = useMemo(() => {
    const income = data?.reduce((sum, p) => sum + p.income, 0) ?? 0
    const expense = data?.reduce((sum, p) => sum + p.expense, 0) ?? 0
    return { income, expense, profit: income - expense }
  }, [data])

  const range = useMemo(() => {
    if (!data?.length) return null
    return { from: monthRange(data[0].month).from, to: monthRange(data[data.length - 1].month).to }
  }, [data])

  const onExport = () => {
    if (!data) return
    exportMonthlyReportCsv(data, t)
    toast.success(t("finance.export.reportSuccess"))
  }

  const average = (value: number) => Math.round(value / Math.max(data?.length ?? 1, 1))

  return (
    <div className="space-y-6">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>{t("finance.reports.title")}</CardTitle>
          <CardDescription>{t("finance.reports.description")}</CardDescription>
          <CardAction className="flex flex-wrap justify-end gap-2">
            <Select
              value={String(months)}
              onValueChange={(value) => set({ months: Number(value) === DEFAULT_MONTHS ? undefined : value })}
            >
              <SelectTrigger size="sm" aria-label={t("finance.reports.period")} className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {MONTH_OPTIONS.map((value) => (
                  <SelectItem key={value} value={String(value)}>
                    {t("finance.reports.months", { count: value })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={onExport} disabled={!data?.length}>
              <DownloadIcon />
              {t("finance.export.report")}
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {isError ? (
            <ErrorState error={error} onRetry={() => void refetch()} />
          ) : isPending ? (
            <Skeleton className="h-96" />
          ) : (
            <div className={cn("overflow-x-auto rounded-lg border transition-opacity", isFetching && "opacity-60")}>
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="hover:bg-transparent">
                    <TableHead>{t("finance.reports.columns.month")}</TableHead>
                    <TableHead className="text-right">{t("finance.reports.columns.income")}</TableHead>
                    <TableHead className="text-right">{t("finance.reports.columns.expense")}</TableHead>
                    <TableHead className="text-right">{t("finance.reports.columns.profit")}</TableHead>
                    <TableHead className="hidden text-right sm:table-cell">{t("finance.reports.columns.margin")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...data].reverse().map((point) => (
                    <TableRow key={point.month}>
                      <TableCell className="whitespace-nowrap">{formatMonthKey(point.month)}</TableCell>
                      <TableCell className="text-right">
                        <Money value={point.income} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Money value={point.expense} />
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        <Money value={point.profit} />
                      </TableCell>
                      <TableCell className="hidden text-right sm:table-cell">
                        <Margin income={point.income} expense={point.expense} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell className="font-semibold">{t("finance.reports.total")}</TableCell>
                    <TableCell className="text-right font-semibold">
                      <Money value={totals.income} />
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      <Money value={totals.expense} />
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      <Money value={totals.profit} />
                    </TableCell>
                    <TableCell className="hidden text-right font-semibold sm:table-cell">
                      <Margin income={totals.income} expense={totals.expense} />
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="text-muted-foreground">{t("finance.reports.average")}</TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      <Money value={average(totals.income)} />
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      <Money value={average(totals.expense)} />
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      <Money value={average(totals.profit)} />
                    </TableCell>
                    <TableCell className="hidden sm:table-cell" />
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {range && (
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>{t("finance.reports.breakdownTitle", { count: months })}</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryBreakdown range={range} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
