"use client"

import { ArrowRightIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo } from "react"

import { paths, ROUTES } from "@/config/routes"
import { useT } from "@/i18n/client"
import { useSession } from "@/modules/auth/components/session-gate"
import { CenterStatusBadge, CrmStatusBadge, ServiceStateBadge } from "@/modules/centers/components/center-badges"
import { useCenters } from "@/modules/centers/hooks/use-centers"
import { getServiceState } from "@/modules/centers/lib/service-state"
import type { Center } from "@/modules/centers/types"
import { DataTable, type DataTableColumn } from "@/shared/components/data-table"
import { ErrorState } from "@/shared/components/error-state"
import { formatDate } from "@/shared/lib/datetime"
import { Button } from "@/shared/ui/button"

/** So‘nggi ulangan 5 ta markaz — har bir rol o‘z ruxsati doirasidagilarni ko‘radi. */
export function RecentCenters() {
  const t = useT()
  const router = useRouter()
  const { can } = useSession()
  const { data, isPending, isError, error, refetch } = useCenters({
    pageSize: 5,
    sortBy: "connectedAt",
    sortOrder: "desc",
  })
  const showCrm = can("centers:technical:view")

  const columns = useMemo<DataTableColumn<Center>[]>(() => {
    const list: DataTableColumn<Center>[] = [
      {
        id: "name",
        header: t("pages.dashboard.columns.name"),
        cell: (center) => (
          <div className="min-w-0">
            <p className="truncate font-medium">{center.name}</p>
            <p className="truncate text-xs text-muted-foreground md:hidden">{center.city}</p>
          </div>
        ),
      },
      { id: "city", header: t("pages.dashboard.columns.city"), hideBelow: "md", cell: (center) => center.city },
      {
        id: "status",
        header: t("pages.dashboard.columns.status"),
        cell: (center) => <CenterStatusBadge status={center.status} />,
      },
      {
        id: "service",
        header: t("pages.dashboard.columns.service"),
        hideBelow: "sm",
        cell: (center) => (
          <div className="flex flex-col items-start gap-1">
            <ServiceStateBadge state={getServiceState(center.service.endDate)} />
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatDate(center.service.endDate, "short")}
            </span>
          </div>
        ),
      },
    ]
    if (showCrm) {
      list.push({
        id: "crm",
        header: t("pages.dashboard.columns.crm"),
        hideBelow: "lg",
        cell: (center) => (center.technical ? <CrmStatusBadge status={center.technical.crmStatus} /> : null),
      })
    }
    list.push({
      id: "connectedAt",
      header: t("pages.dashboard.columns.connectedAt"),
      hideBelow: "xl",
      cell: (center) => <span className="whitespace-nowrap">{formatDate(center.connectedAt)}</span>,
    })
    return list
  }, [t, showCrm])

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">{t("pages.dashboard.recentCentersTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("pages.dashboard.recentCentersDescription")}</p>
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href={ROUTES.centers}>
            {t("pages.dashboard.viewAll")}
            <ArrowRightIcon />
          </Link>
        </Button>
      </div>
      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} className="rounded-xl border" />
      ) : (
        <DataTable
          columns={columns}
          rows={data?.items}
          getRowId={(center) => center._id}
          loading={isPending}
          onRowClick={(center) => router.push(paths.center(center._id))}
          rowLabel={(center) => center.name}
        />
      )}
    </section>
  )
}
