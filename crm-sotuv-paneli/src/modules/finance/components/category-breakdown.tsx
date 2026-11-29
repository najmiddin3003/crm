"use client"

import { PieChartIcon } from "lucide-react"

import { useT } from "@/i18n/client"
import type { DateRange } from "@/services/core/types"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { formatCompactMoney, formatPercent } from "@/shared/lib/number"
import { cn } from "@/shared/lib/utils"
import { Skeleton } from "@/shared/ui/skeleton"

import { useFinanceBreakdown } from "../hooks/use-finance"
import type { TransactionType } from "../types"
import { FINANCE_SERIES_VARS } from "./finance-chart"

/**
 * Bitta tur (kirim yoki chiqim) toifalari: gorizontal chiziqlar. Rang — turning o‘z rangi
 * (grafikdagi bilan bir xil), har bir qatorda nom, summa va ulush matn bilan — rangga bog‘liq emas.
 */
function BreakdownList({ type, range }: { type: TransactionType; range: DateRange }) {
  const t = useT()
  const { data, isPending, isError, error, refetch } = useFinanceBreakdown(type, range)

  return (
    <section aria-labelledby={`breakdown-${type}`} className="min-w-0 space-y-3">
      <h3 id={`breakdown-${type}`} className="flex items-center gap-2 text-sm font-medium">
        <span className="size-2.5 rounded-[3px]" style={{ backgroundColor: `var(--color-${type})` }} aria-hidden />
        {t(`finance.series.${type}`)}
        {data && data.length > 0 && (
          <span className="font-normal text-muted-foreground tabular-nums">
            · {formatCompactMoney(data.reduce((sum, item) => sum + item.amount, 0))}
          </span>
        )}
      </h3>
      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-8" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <EmptyState icon={PieChartIcon} title={t("finance.breakdown.empty")} className="py-6" />
      ) : (
        <ul className="space-y-3">
          {data.map((item) => (
            <li key={item.category}>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate text-muted-foreground">{t(`enums.transactionCategory.${item.category}`)}</span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-medium">{formatCompactMoney(item.amount)}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{formatPercent(item.share, 1)}</span>
                </span>
              </div>
              <div className="h-2 rounded-full bg-muted" aria-hidden>
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.max(2, item.share)}%`, backgroundColor: `var(--color-${type})` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Kirim va chiqim toifalari yonma-yon (telefonda — ustma-ust). */
export function CategoryBreakdown({ range, className }: { range: DateRange; className?: string }) {
  return (
    <div className={cn("grid grid-cols-1 gap-8 md:grid-cols-2", FINANCE_SERIES_VARS, className)}>
      <BreakdownList type="income" range={range} />
      <BreakdownList type="expense" range={range} />
    </div>
  )
}
