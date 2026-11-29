"use client"

import { ArrowLeftIcon, BarChart3Icon, PencilIcon, SearchXIcon, ServerCrashIcon, Table2Icon } from "lucide-react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useMemo } from "react"

import { paths } from "@/config/routes"
import { useT } from "@/i18n/client"
import { Can } from "@/modules/auth/components/can"
import { CenterStatusBadge, CrmStatusBadge } from "@/modules/centers/components/center-badges"
import { useCenters } from "@/modules/centers/hooks/use-centers"
import type { Center } from "@/modules/centers/types"
import { getErrorCode } from "@/services/core/errors"
import { useBreadcrumbLabel } from "@/shared/components/breadcrumb-labels"
import { CopyButton } from "@/shared/components/copy-button"
import { DataTable, type DataTableColumn } from "@/shared/components/data-table"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { InfoList, InfoRow } from "@/shared/components/info-list"
import { PageHeader } from "@/shared/components/page-header"
import { pickEnum, useQueryState } from "@/shared/hooks/use-query-state"
import { formatDateTime } from "@/shared/lib/datetime"
import { formatDuration } from "@/shared/lib/number"
import { cn } from "@/shared/lib/utils"
import { Alert, AlertDescription } from "@/shared/ui/alert"
import { Button } from "@/shared/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card"
import { Skeleton } from "@/shared/ui/skeleton"

import { ServerStatusBadge } from "../components/infrastructure-badges"
import { ServerMetricsChart } from "../components/server-metrics-chart"
import { useServer, useServerMetrics } from "../hooks/use-infrastructure"
import type { MetricRange } from "../types"

const RANGES: readonly MetricRange[] = ["1h", "24h", "7d"]

export function ServerDetailView() {
  const t = useT()
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const { get, set } = useQueryState()
  const range = pickEnum(get("range"), RANGES) ?? "24h"
  const showTable = get("view") === "table"

  const server = useServer(id)
  const metrics = useServerMetrics(id, range)
  const centers = useCenters({ serverId: id, pageSize: 50, sortBy: "name" })
  useBreadcrumbLabel(id, server.data?.name)

  const centerColumns = useMemo<DataTableColumn<Center>[]>(
    () => [
      { id: "name", header: t("centers.columns.name"), cell: (c) => <span className="font-medium">{c.name}</span> },
      {
        id: "domain",
        header: t("centers.detail.fields.domain"),
        hideBelow: "md",
        cell: (c) => <span className="font-mono text-xs">{c.technical?.domain ?? "—"}</span>,
      },
      { id: "status", header: t("centers.columns.status"), cell: (c) => <CenterStatusBadge status={c.status} /> },
      {
        id: "crm",
        header: t("centers.columns.crm"),
        hideBelow: "sm",
        cell: (c) => (c.technical ? <CrmStatusBadge status={c.technical.crmStatus} /> : null),
      },
    ],
    [t]
  )

  if (server.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    )
  }
  if (server.isError) {
    return getErrorCode(server.error) === "not_found" ? (
      <EmptyState
        icon={SearchXIcon}
        title={t("infrastructure.server.notFoundTitle")}
        description={t("infrastructure.server.notFoundDescription")}
        className="rounded-xl border"
        action={
          <Button asChild variant="outline">
            <Link href={paths.servers}>
              <ArrowLeftIcon />
              {t("infrastructure.server.backToList")}
            </Link>
          </Button>
        }
      />
    ) : (
      <ErrorState error={server.error} onRetry={() => void server.refetch()} className="rounded-xl border" />
    )
  }

  const s = server.data
  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{s.name}</span>
            <ServerStatusBadge status={s.status} />
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {s.provider} · {s.location} ·
            <span className="inline-flex items-center gap-1 font-mono">
              {s.ipAddress}
              <CopyButton value={s.ipAddress} label={s.ipAddress} />
            </span>
          </span>
        }
        actions={
          <Can permission="infrastructure:manage">
            <Button asChild variant="outline">
              <Link href={paths.serverEdit(s._id)}>
                <PencilIcon />
                {t("infrastructure.server.edit")}
              </Link>
            </Button>
          </Can>
        }
      />

      {s.status === "offline" && (
        <Alert variant="destructive">
          <ServerCrashIcon />
          <AlertDescription>{t("infrastructure.server.offlineNote")}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <CardTitle>{t("infrastructure.server.monitoringTitle")}</CardTitle>
            <CardDescription>{t("infrastructure.server.monitoringDescription")}</CardDescription>
          </div>
          {/* Filtrlar — bitta qatorda, grafik ustida */}
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label={t("infrastructure.server.range.label")} className="inline-flex rounded-lg border p-0.5">
              {RANGES.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={range === value}
                  onClick={() => set({ range: value === "24h" ? undefined : value }, { resetPage: false })}
                  className={cn(
                    "rounded-md px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-2",
                    range === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t(`infrastructure.server.range.${value}`)}
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              aria-pressed={showTable}
              onClick={() => set({ view: showTable ? undefined : "table" }, { resetPage: false })}
            >
              {showTable ? <BarChart3Icon /> : <Table2Icon />}
              {showTable ? t("infrastructure.server.showChart") : t("infrastructure.server.showTable")}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {metrics.data ? (
            <ServerMetricsChart
              points={metrics.data}
              range={range}
              refreshing={metrics.isFetching && metrics.isPlaceholderData}
              showTable={showTable}
            />
          ) : (
            <Skeleton className="h-80" />
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("infrastructure.server.specsTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <InfoList>
              <InfoRow label={t("infrastructure.server.os")}>{s.os}</InfoRow>
              <InfoRow label={t("infrastructure.server.cpuCores")}>
                {t("infrastructure.server.cpuCoresValue", { count: s.specs.cpuCores })}
              </InfoRow>
              <InfoRow label={t("infrastructure.server.ram")}>{t("infrastructure.server.gb", { count: s.specs.ramGb })}</InfoRow>
              <InfoRow label={t("infrastructure.server.disk")}>{t("infrastructure.server.gb", { count: s.specs.diskGb })}</InfoRow>
            </InfoList>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("infrastructure.server.statusTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <InfoList>
              <InfoRow label={t("infrastructure.server.uptime")}>
                {s.status === "offline" ? "—" : formatDuration(s.uptimeSeconds)}
              </InfoRow>
              <InfoRow label={t("infrastructure.server.lastChecked")}>{formatDateTime(s.lastCheckedAt)}</InfoRow>
              <InfoRow label={t("infrastructure.server.provider")}>{s.provider}</InfoRow>
              <InfoRow label={t("infrastructure.server.location")}>{s.location}</InfoRow>
              {s.notes && (
                <InfoRow label={t("infrastructure.server.notes")}>
                  <span className="text-pretty">{s.notes}</span>
                </InfoRow>
              )}
            </InfoList>
          </CardContent>
        </Card>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">{t("infrastructure.server.centersTitle")}</h2>
        <DataTable
          columns={centerColumns}
          rows={centers.data?.items}
          getRowId={(c) => c._id}
          loading={centers.isPending}
          onRowClick={(c) => router.push(paths.center(c._id))}
          rowLabel={(c) => c.name}
          skeletonRows={3}
          empty={<EmptyState icon={SearchXIcon} title={t("infrastructure.server.centersEmpty")} />}
        />
      </section>
    </div>
  )
}
