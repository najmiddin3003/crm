"use client"

import { useMemo } from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { useT } from "@/i18n/client"
import { formatMonthKey } from "@/shared/lib/datetime"
import { formatCompactMoney, formatMoney } from "@/shared/lib/number"
import { cn } from "@/shared/lib/utils"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/shared/ui/chart"

import type { MonthlyFinancePoint } from "../types"

type SeriesKey = "income" | "expense"
const SERIES: SeriesKey[] = ["income", "expense"]

/**
 * Ranglar — dataviz palitrasining 1–2-slotlari (ko‘k — kirim, to‘q sariq — chiqim), qat’iy tartibda;
 * monitoring grafigi bilan bir xil. validate_palette.js: yorug‘ (#ffffff) va qorong‘i (#18181b) fonda
 * barcha tekshiruvlar o‘tgan; yorug‘ fonda to‘q sariq 2,88:1 (< 3:1) — shuning uchun legend'da jami
 * summalar va jadval ko‘rinishi bor, rang yolg‘iz o‘zi ma’no tashimaydi.
 */
export const FINANCE_COLORS: Record<SeriesKey, { light: string; dark: string }> = {
  income: { light: "#257de0", dark: "#338ced" },
  expense: { light: "#f47230", dark: "#e76624" },
}

/** Grafikdan tashqaridagi legend/toifa chiziqlari uchun ham o‘sha ranglar (`.dark` bilan). */
export const FINANCE_SERIES_VARS =
  "[--color-income:#257de0] [--color-expense:#f47230] dark:[--color-income:#338ced] dark:[--color-expense:#e76624]"

interface FinanceChartProps {
  points: MonthlyFinancePoint[]
  showTable?: boolean
  /** Grafik balandligi (Tailwind klassi). */
  heightClass?: string
  refreshing?: boolean
}

/** Oylar bo‘yicha kirim va chiqim (guruhlangan ustunlar, bitta o‘q — ikkalasi ham so‘mda). */
export function FinanceChart({ points, showTable = false, heightClass = "h-72", refreshing = false }: FinanceChartProps) {
  const t = useT()
  const config = useMemo<ChartConfig>(
    () => Object.fromEntries(SERIES.map((key) => [key, { label: t(`finance.series.${key}`), theme: FINANCE_COLORS[key] }])),
    [t]
  )
  const totals = useMemo(
    () => ({
      income: points.reduce((sum, p) => sum + p.income, 0),
      expense: points.reduce((sum, p) => sum + p.expense, 0),
    }),
    [points]
  )
  const profit = totals.income - totals.expense

  return (
    <div className={cn("space-y-4", FINANCE_SERIES_VARS)}>
      {/* Legend: rang kaliti + nom + davr bo‘yicha jami (rangga bog‘liq bo‘lmagan aniq qiymat) */}
      <ul
        className="flex flex-wrap items-center gap-x-6 gap-y-2"
        aria-label={t("finance.chart.legend", { count: points.length })}
      >
        {SERIES.map((key) => (
          <li key={key} className="flex items-center gap-2 text-sm">
            <span className="size-2.5 rounded-[3px]" style={{ backgroundColor: `var(--color-${key})` }} aria-hidden />
            <span className="text-muted-foreground">{t(`finance.series.${key}`)}</span>
            <span className="font-semibold tabular-nums">{formatCompactMoney(totals[key])}</span>
          </li>
        ))}
        <li className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">{t("finance.series.profit")}</span>
          <span className={cn("font-semibold tabular-nums", profit < 0 && "text-destructive")}>
            {formatCompactMoney(profit)}
          </span>
        </li>
      </ul>

      {showTable ? (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-medium">{t("finance.reports.columns.month")}</th>
                <th className="px-3 py-2 text-right font-medium">{t("finance.series.income")}</th>
                <th className="px-3 py-2 text-right font-medium">{t("finance.series.expense")}</th>
                <th className="px-3 py-2 text-right font-medium">{t("finance.series.profit")}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[...points].reverse().map((point) => (
                <tr key={point.month}>
                  <td className="px-3 py-1.5 whitespace-nowrap">{formatMonthKey(point.month)}</td>
                  <td className="px-3 py-1.5 text-right whitespace-nowrap tabular-nums">{formatMoney(point.income)}</td>
                  <td className="px-3 py-1.5 text-right whitespace-nowrap tabular-nums">{formatMoney(point.expense)}</td>
                  <td
                    className={cn(
                      "px-3 py-1.5 text-right whitespace-nowrap tabular-nums",
                      point.profit < 0 && "text-destructive"
                    )}
                  >
                    {formatMoney(point.profit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ChartContainer config={config} className={cn("aspect-auto w-full transition-opacity", heightClass, refreshing && "opacity-50")}>
          <BarChart data={points} barGap={2} barCategoryGap="28%" margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tickFormatter={(month: string) => formatMonthKey(month, true)}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={56}
              tickFormatter={(value: number) => formatCompactMoney(value, false)}
            />
            <ChartTooltip
              cursor={{ fillOpacity: 0.4 }}
              content={
                <ChartTooltipContent
                  indicator="dot"
                  labelFormatter={(_, payload) => {
                    const month = payload?.[0]?.payload?.month as string | undefined
                    return month ? formatMonthKey(month) : ""
                  }}
                  formatter={(value, name, item) => (
                    <div className="flex w-full flex-col gap-1">
                      <div className="flex items-center justify-between gap-4">
                        <span className="flex items-center gap-2 text-muted-foreground">
                          <span
                            className="size-2.5 rounded-[3px]"
                            style={{ backgroundColor: `var(--color-${name as SeriesKey})` }}
                            aria-hidden
                          />
                          {config[name as SeriesKey]?.label}
                        </span>
                        <span className="font-semibold tabular-nums">{formatMoney(Number(value))}</span>
                      </div>
                      {/* Sof foyda — oxirgi qator ostida (alohida seriya emas). */}
                      {name === "expense" && (
                        <div className="flex items-center justify-between gap-4 border-t pt-1">
                          <span className="text-muted-foreground">{t("finance.series.profit")}</span>
                          <span className="font-semibold tabular-nums">
                            {formatMoney(Number((item.payload as MonthlyFinancePoint).profit))}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                  hideIndicator
                />
              }
            />
            {SERIES.map((key) => (
              <Bar
                key={key}
                dataKey={key}
                fill={`var(--color-${key})`}
                radius={[4, 4, 0, 0]}
                maxBarSize={28}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ChartContainer>
      )}
    </div>
  )
}
