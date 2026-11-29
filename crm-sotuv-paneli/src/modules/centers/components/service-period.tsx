"use client"

import { useT } from "@/i18n/client"
import { calendarDaysUntil, formatDate } from "@/shared/lib/datetime"

import { getServiceState } from "../lib/service-state"
import type { ServicePeriod } from "../types"
import { ServiceStateBadge } from "./center-badges"

/** Jadval katagi: holat belgisi + "29.11.2027 gacha · 365 kun qoldi". */
export function ServicePeriodCell({ service }: { service: ServicePeriod }) {
  const t = useT()
  const days = calendarDaysUntil(service.endDate)
  return (
    <div className="flex flex-col items-start gap-1">
      <ServiceStateBadge state={getServiceState(service.endDate)} />
      <span className="text-xs whitespace-nowrap text-muted-foreground">
        {t("centers.serviceUntil", { date: formatDate(service.endDate, "short") })}
        {" · "}
        {days >= 0 ? t("centers.daysLeft", { count: days }) : t("centers.daysOverdue", { count: -days })}
      </span>
    </div>
  )
}
