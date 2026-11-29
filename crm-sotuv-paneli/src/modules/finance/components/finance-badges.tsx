"use client"

import { useT } from "@/i18n/client"
import { StatusBadge } from "@/shared/components/status-badge"
import { formatMoney } from "@/shared/lib/number"
import { cn } from "@/shared/lib/utils"

import type { TransactionStatus, TransactionType } from "../types"

export function TransactionStatusBadge({ status }: { status: TransactionStatus }) {
  const t = useT()
  return (
    <StatusBadge tone={status === "active" ? "success" : "neutral"}>{t(`finance.status.${status}`)}</StatusBadge>
  )
}

/**
 * Summa ishorasi bilan: kirim "+", chiqim "−". Rang qo‘shimcha (ma’no ishorada ham bor).
 * Bekor qilingan yozuv — chizilgan va xira.
 */
export function TransactionAmount({
  type,
  amount,
  cancelled = false,
  className,
}: {
  type: TransactionType
  amount: number
  cancelled?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        "font-medium whitespace-nowrap tabular-nums",
        type === "income" && !cancelled && "text-success",
        cancelled && "text-muted-foreground line-through",
        className
      )}
    >
      {type === "income" ? "+" : "−"}
      {formatMoney(amount)}
    </span>
  )
}
