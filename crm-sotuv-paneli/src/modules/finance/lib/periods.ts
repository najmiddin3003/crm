import type { DateRange } from "@/services/core/types"
import { getZonedParts, lastMonthKeys, monthRange } from "@/shared/lib/datetime"

/** Kirim-chiqimlar ro‘yxatidagi tayyor davrlar (Toshkent vaqti bo‘yicha). */
export const FINANCE_PERIODS = ["thisMonth", "lastMonth", "last3Months", "thisYear", "all"] as const
export type FinancePeriod = (typeof FINANCE_PERIODS)[number]

/** Davr → sana oralig‘i. "all" — cheklovsiz (`undefined`). */
export function periodRange(period: FinancePeriod, now: Date = new Date()): DateRange | undefined {
  const [prev, current] = lastMonthKeys(2, now)
  switch (period) {
    case "thisMonth":
      return monthRange(current)
    case "lastMonth":
      return monthRange(prev)
    case "last3Months":
      return { from: monthRange(lastMonthKeys(3, now)[0]).from, to: monthRange(current).to }
    case "thisYear":
      return { from: monthRange(`${getZonedParts(now).year}-01`).from, to: monthRange(current).to }
    case "all":
      return undefined
  }
}

/** O‘zgarish foizi (o‘tgan davrga nisbatan). O‘tgan davr 0 bo‘lsa — `null`. */
export function percentChange(current: number, previous: number): number | null {
  if (!previous) return null
  return Math.round(((current - previous) / previous) * 1000) / 10
}

/** Rentabellik: sof foyda / tushum, foizda. Tushum 0 bo‘lsa — `null`. */
export function profitMargin(income: number, expense: number): number | null {
  if (!income) return null
  return Math.round(((income - expense) / income) * 1000) / 10
}
