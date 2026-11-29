"use client"

import { useMemo } from "react"
import { CartesianGrid, Line, LineChart, XAxis, YAxis, type LabelProps } from "recharts"

import { useT } from "@/i18n/client"
import { formatDate, formatDateTime, formatTime } from "@/shared/lib/datetime"
import { formatPercent } from "@/shared/lib/number"
import { cn } from "@/shared/lib/utils"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/shared/ui/chart"

import type { MetricPoint, MetricRange } from "../types"

type SeriesKey = "cpu" | "ram" | "disk"
const SERIES: SeriesKey[] = ["cpu", "ram", "disk"]

/**
 * Ranglar — dataviz palitrasining 1–3-slotlari (ko‘k, to‘q sariq, zangori), qat’iy tartibda.
 * validate_palette.js bilan tekshirilgan: yorug‘ (#ffffff) va qorong‘i (#18181b) fonda barcha
 * tekshiruvlar o‘tgan. Yorug‘ fonda 2 ta rang 3:1 dan past — shuning uchun legend'da joriy qiymat,
 * chiziq oxirida yorliq va jadval ko‘rinishi bor (rang yolg‘iz o‘zi ma’no tashimaydi).
 */
export const METRIC_COLORS: Record<SeriesKey, { light: string; dark: string }> = {
  cpu: { light: "#257de0", dark: "#338ced" },
  ram: { light: "#f47230", dark: "#e76624" },
  disk: { light: "#00b894", dark: "#00a888" },
}

/** Grafikdan tashqaridagi legend uchun ham o‘sha ranglar (Tailwind o‘zgaruvchilari, `.dark` bilan). */
const SERIES_VARS =
  "[--color-cpu:#257de0] [--color-ram:#f47230] [--color-disk:#00b894] dark:[--color-cpu:#338ced] dark:[--color-ram:#e76624] dark:[--color-disk:#00a888]"

/** Chiziq oxiridagi yorliqlar bir-biriga shuncha foizdan yaqin bo‘lsa — ko‘rsatilmaydi (legend yetarli). */
const LABEL_MIN_GAP = 8

/** Faqat oxirgi nuqtaga yorliq: "CPU 34%". Matn rangi — matn tokeni, seriya rangi emas. */
function endLabel(name: string, lastIndex: number) {
  return function EndLabel(props: LabelProps) {
    if (props.index !== lastIndex) return <g />
    return (
      <text x={Number(props.x) + 8} y={Number(props.y)} dy={4} className="fill-foreground text-xs">
        {`${name} ${Math.round(Number(props.value))}%`}
      </text>
    )
  }
}

interface ServerMetricsChartProps {
  points: MetricPoint[]
  range: MetricRange
  /** Yangi davr yuklanmoqda — oldingi grafik xira holda qoladi (sakrash yo‘q). */
  refreshing?: boolean
  showTable: boolean
}

export function ServerMetricsChart({ points, range, refreshing = false, showTable }: ServerMetricsChartProps) {
  const t = useT()
  const config = useMemo<ChartConfig>(
    () =>
      Object.fromEntries(
        SERIES.map((key) => [key, { label: t(`infrastructure.usage.${key}`), theme: METRIC_COLORS[key] }])
      ),
    [t]
  )
  const last = points.at(-1)

  // Chiziq oxiridagi yorliqlar to‘qnashmasa — ko‘rsatiladi.
  const showEndLabels = useMemo(() => {
    if (!last) return false
    const values = SERIES.map((key) => last[key]).sort((a, b) => a - b)
    return values.every((value, i) => i === 0 || value - values[i - 1] >= LABEL_MIN_GAP)
  }, [last])

  const formatTick = (value: string) => (range === "7d" ? formatDate(value, "short").slice(0, 5) : formatTime(value))

  return (
    // Seriya ranglari wrapper'da — legend kalitlari ham grafik bilan bir xil rangda (yorug‘/qorong‘i).
    <div className={cn("space-y-4", SERIES_VARS)}>
      {/* Legend: chiziq kaliti + nom + joriy qiymat */}
      <ul className="flex flex-wrap items-center gap-x-6 gap-y-2" aria-label={t("infrastructure.server.current")}>
        {SERIES.map((key) => (
          <li key={key} className="flex items-center gap-2 text-sm">
            <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: `var(--color-${key})` }} aria-hidden />
            <span className="text-muted-foreground">{t(`infrastructure.usage.${key}`)}</span>
            <span className="font-semibold tabular-nums">{last ? `${Math.round(last[key])}%` : "—"}</span>
          </li>
        ))}
      </ul>

      {showTable ? (
        <div className="max-h-72 overflow-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-medium">{t("infrastructure.server.tableTime")}</th>
                {SERIES.map((key) => (
                  <th key={key} className="px-3 py-2 text-right font-medium">
                    {t(`infrastructure.usage.${key}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {[...points].reverse().map((point) => (
                <tr key={point.timestamp}>
                  <td className="px-3 py-1.5 whitespace-nowrap">{formatDateTime(point.timestamp)}</td>
                  {SERIES.map((key) => (
                    <td key={key} className="px-3 py-1.5 text-right tabular-nums">
                      {formatPercent(point[key], 1)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ChartContainer
          config={config}
          className={cn("aspect-auto h-72 w-full transition-opacity", refreshing && "opacity-50")}
        >
          <LineChart data={points} margin={{ top: 8, right: showEndLabels ? 64 : 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="timestamp"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={40}
              tickFormatter={formatTick}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickFormatter={(value: number) => `${value}%`}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <ChartTooltip
              cursor={{ strokeWidth: 1 }}
              content={
                <ChartTooltipContent
                  indicator="line"
                  labelFormatter={(_, payload) => {
                    const timestamp = payload?.[0]?.payload?.timestamp as string | undefined
                    return timestamp ? formatDateTime(timestamp) : ""
                  }}
                  formatter={(value, name) => (
                    <div className="flex w-full items-center justify-between gap-4">
                      <span className="text-muted-foreground">{config[name as SeriesKey]?.label}</span>
                      <span className="font-semibold tabular-nums">{formatPercent(Number(value), 1)}</span>
                    </div>
                  )}
                />
              }
            />
            {SERIES.map((key) => (
              <Line
                key={key}
                dataKey={key}
                type="monotone"
                stroke={`var(--color-${key})`}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--background)" }}
                isAnimationActive={false}
                label={showEndLabels ? endLabel(`${config[key]?.label}`, points.length - 1) : undefined}
              />
            ))}
          </LineChart>
        </ChartContainer>
      )}
    </div>
  )
}
