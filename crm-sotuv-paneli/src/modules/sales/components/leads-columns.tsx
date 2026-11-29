"use client"

import { useMemo } from "react"

import { useT } from "@/i18n/client"
import type { DataTableColumn } from "@/shared/components/data-table"
import { calendarDaysUntil, formatDate, formatRelativeDays } from "@/shared/lib/datetime"
import { formatCompactMoney } from "@/shared/lib/number"
import { cn } from "@/shared/lib/utils"

import type { Lead } from "../types"
import { LeadStageBadge } from "./lead-stage-badge"

const isOpen = (lead: Lead) => lead.stage !== "won" && lead.stage !== "lost"

/** Lidlar jadvali ustunlari. Menejer ustuni — barcha lidlarni ko‘radigan direktorga. */
export function useLeadColumns(showManager: boolean): DataTableColumn<Lead>[] {
  const t = useT()

  return useMemo(() => {
    const columns: DataTableColumn<Lead>[] = [
      {
        id: "center",
        header: t("sales.columns.center"),
        sortKey: "centerName",
        cell: (lead) => (
          <div className="min-w-0 max-w-64">
            <p className="truncate font-medium">{lead.centerName}</p>
            <p className="truncate text-xs text-muted-foreground">
              {lead.contactName}
              <span className="md:hidden"> · {lead.city}</span>
            </p>
          </div>
        ),
      },
      { id: "city", header: t("sales.columns.city"), hideBelow: "md", cell: (lead) => lead.city },
      { id: "stage", header: t("sales.columns.stage"), cell: (lead) => <LeadStageBadge stage={lead.stage} /> },
      {
        id: "amount",
        header: t("sales.columns.amount"),
        sortKey: "dealAmount",
        align: "right",
        hideBelow: "sm",
        cell: (lead) =>
          lead.dealAmount !== null ? (
            <span className="whitespace-nowrap tabular-nums">{formatCompactMoney(lead.dealAmount)}</span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: "nextAction",
        header: t("sales.columns.nextAction"),
        sortKey: "nextActionDueAt",
        hideBelow: "lg",
        cell: (lead) => {
          if (!lead.nextAction || !isOpen(lead)) return <span className="text-muted-foreground">—</span>
          const overdue = calendarDaysUntil(lead.nextAction.dueAt) < 0
          return (
            <div className="min-w-0 max-w-56">
              <p className="truncate">{lead.nextAction.text}</p>
              <p className={cn("text-xs", overdue ? "font-medium text-destructive" : "text-muted-foreground")}>
                {formatRelativeDays(lead.nextAction.dueAt)}
              </p>
            </div>
          )
        },
      },
    ]

    if (showManager) {
      columns.push({
        id: "manager",
        header: t("sales.columns.manager"),
        hideBelow: "xl",
        cell: (lead) => <span className="whitespace-nowrap">{lead.managerName}</span>,
      })
    }

    columns.push({
      id: "updated",
      header: t("sales.columns.updated"),
      sortKey: "stageChangedAt",
      hideBelow: "xl",
      cell: (lead) => <span className="whitespace-nowrap">{formatDate(lead.stageChangedAt)}</span>,
    })

    return columns
  }, [t, showManager])
}
