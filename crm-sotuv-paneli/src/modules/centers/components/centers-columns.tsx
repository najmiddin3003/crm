"use client"

import { useMemo } from "react"

import { useT } from "@/i18n/client"
import { useSession } from "@/modules/auth/components/session-gate"
import type { DataTableColumn } from "@/shared/components/data-table"
import { formatDate } from "@/shared/lib/datetime"

import type { Center } from "../types"
import { CenterStatusBadge, CrmStatusBadge } from "./center-badges"
import { ServicePeriodCell } from "./service-period"

/**
 * Markazlar jadvali ustunlari — rolga qarab: texnik ustunlar (domen, server, CRM) faqat
 * IT va direktorga, menejer ustuni — barcha markazlarni ko‘radigan direktorga.
 */
export function useCenterColumns(): DataTableColumn<Center>[] {
  const t = useT()
  const { can } = useSession()
  const showTechnical = can("centers:technical:view")
  const showManager = can("centers:business:view") && can("centers:view:all")

  return useMemo(() => {
    const columns: DataTableColumn<Center>[] = [
      {
        id: "name",
        header: t("centers.columns.name"),
        sortKey: "name",
        cell: (center) => (
          <div className="min-w-0 max-w-64">
            <p className="truncate font-medium">{center.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              <span className="md:hidden">{center.city}</span>
              {showTechnical && center.technical?.domain && (
                <span className="hidden font-mono md:inline">{center.technical.domain}</span>
              )}
            </p>
          </div>
        ),
      },
      { id: "city", header: t("centers.columns.city"), sortKey: "city", hideBelow: "md", cell: (c) => c.city },
      {
        id: "status",
        header: t("centers.columns.status"),
        cell: (center) => <CenterStatusBadge status={center.status} />,
      },
      {
        id: "service",
        header: t("centers.columns.service"),
        sortKey: "serviceEndDate",
        hideBelow: "sm",
        cell: (center) => <ServicePeriodCell service={center.service} />,
      },
    ]

    if (showManager) {
      columns.push({
        id: "manager",
        header: t("centers.columns.manager"),
        hideBelow: "xl",
        cell: (center) => <span className="whitespace-nowrap">{center.business?.managerName}</span>,
      })
    }

    if (showTechnical) {
      columns.push(
        {
          id: "server",
          header: t("centers.columns.server"),
          hideBelow: "lg",
          cell: (center) =>
            center.technical?.serverName ? (
              <div className="whitespace-nowrap">
                <p>{center.technical.serverName}</p>
                <p className="font-mono text-xs text-muted-foreground">{center.technical.serverIp}</p>
              </div>
            ) : (
              <span className="text-muted-foreground">—</span>
            ),
        },
        {
          id: "crm",
          header: t("centers.columns.crm"),
          hideBelow: "md",
          cell: (center) => (center.technical ? <CrmStatusBadge status={center.technical.crmStatus} /> : null),
        }
      )
    }

    columns.push({
      id: "connectedAt",
      header: t("centers.columns.connectedAt"),
      sortKey: "connectedAt",
      hideBelow: "xl",
      cell: (center) => <span className="whitespace-nowrap">{formatDate(center.connectedAt)}</span>,
    })

    return columns
  }, [t, showManager, showTechnical])
}
