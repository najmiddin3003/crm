"use client"

import { PlusIcon, ServerOffIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo } from "react"

import { paths } from "@/config/routes"
import { useT } from "@/i18n/client"
import { Can } from "@/modules/auth/components/can"
import { DataTable, type DataTableColumn } from "@/shared/components/data-table"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { PageHeader } from "@/shared/components/page-header"
import { SearchInput } from "@/shared/components/search-input"
import { pickEnum, pickPositiveInt, useQueryState } from "@/shared/hooks/use-query-state"
import { formatDuration } from "@/shared/lib/number"
import { Button } from "@/shared/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select"

import { ServerStatusBadge } from "../components/infrastructure-badges"
import { UsageMeter } from "../components/usage-meter"
import { useServers } from "../hooks/use-infrastructure"
import type { Server, ServerListParams, ServerSortField, ServerStatus } from "../types"

const ALL = "all"
const STATUSES: ServerStatus[] = ["online", "warning", "offline", "maintenance"]
const SORT_FIELDS: readonly ServerSortField[] = ["name", "status", "cpu", "ram", "centerCount"]

export function ServersListView() {
  const t = useT()
  const router = useRouter()
  const { get, set } = useQueryState()

  const params = useMemo<ServerListParams>(
    () => ({
      search: get("search"),
      status: pickEnum(get("status"), STATUSES),
      provider: get("provider"),
      sortBy: pickEnum(get("sort"), SORT_FIELDS) ?? "name",
      sortOrder: pickEnum(get("order"), ["asc", "desc"] as const) ?? "asc",
      page: pickPositiveInt(get("page"), 1),
      pageSize: 20,
    }),
    [get]
  )
  const { data, isPending, isFetching, isError, error, refetch } = useServers(params)
  // Provayderlar ro‘yxati filtr uchun — barcha serverlardan.
  const all = useServers({ pageSize: 100 })
  const providers = useMemo(
    () => [...new Set((all.data?.items ?? []).map((server) => server.provider))].sort(),
    [all.data]
  )

  const columns = useMemo<DataTableColumn<Server>[]>(
    () => [
      {
        id: "name",
        header: t("infrastructure.servers.columns.name"),
        sortKey: "name",
        cell: (server) => (
          <div className="min-w-0">
            <p className="truncate font-mono font-medium">{server.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {server.location}
              <span className="font-mono md:hidden"> · {server.ipAddress}</span>
            </p>
          </div>
        ),
      },
      { id: "provider", header: t("infrastructure.servers.columns.provider"), hideBelow: "lg", cell: (s) => s.provider },
      {
        id: "ip",
        header: t("infrastructure.servers.columns.ip"),
        hideBelow: "md",
        cell: (server) => <span className="font-mono">{server.ipAddress}</span>,
      },
      {
        id: "status",
        header: t("infrastructure.servers.columns.status"),
        sortKey: "status",
        cell: (server) => <ServerStatusBadge status={server.status} />,
      },
      {
        id: "usage",
        header: `${t("infrastructure.servers.columns.cpu")} / ${t("infrastructure.servers.columns.ram")} / ${t("infrastructure.servers.columns.disk")}`,
        hideBelow: "sm",
        className: "w-56",
        cell: (server) => (
          <div className="w-48 space-y-1">
            <UsageMeter label={t("infrastructure.usage.cpu")} value={server.usage.cpu} />
            <UsageMeter label={t("infrastructure.usage.ram")} value={server.usage.ram} />
            <UsageMeter label={t("infrastructure.usage.disk")} value={server.usage.disk} />
          </div>
        ),
      },
      {
        id: "centers",
        header: t("infrastructure.servers.columns.centers"),
        sortKey: "centerCount",
        align: "right",
        hideBelow: "md",
        cell: (server) => <span className="tabular-nums">{server.centerCount}</span>,
      },
      {
        id: "uptime",
        header: t("infrastructure.servers.columns.uptime"),
        hideBelow: "xl",
        cell: (server) => (
          <span className="whitespace-nowrap">{server.status === "offline" ? "—" : formatDuration(server.uptimeSeconds)}</span>
        ),
      },
    ],
    [t]
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("infrastructure.servers.title")}
        description={data ? t("infrastructure.servers.description", { count: data.total }) : undefined}
        actions={
          <Can permission="infrastructure:manage">
            <Button asChild>
              <Link href={paths.newServer}>
                <PlusIcon />
                {t("infrastructure.servers.add")}
              </Link>
            </Button>
          </Can>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <SearchInput
          value={params.search ?? ""}
          placeholder={t("infrastructure.servers.searchPlaceholder")}
          onSearch={(search) => set({ search })}
          className="sm:max-w-sm"
        />
        <Select value={params.status ?? ALL} onValueChange={(value) => set({ status: value === ALL ? undefined : value })}>
          <SelectTrigger className="w-full sm:w-48" aria-label={t("infrastructure.servers.filters.status")}>
            <span className="text-muted-foreground">{t("infrastructure.servers.filters.status")}:</span>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("centers.filters.all")}</SelectItem>
            {STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {t(`enums.serverStatus.${status}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={params.provider ?? ALL} onValueChange={(value) => set({ provider: value === ALL ? undefined : value })}>
          <SelectTrigger className="w-full sm:w-52" aria-label={t("infrastructure.servers.filters.provider")}>
            <span className="text-muted-foreground">{t("infrastructure.servers.filters.provider")}:</span>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("centers.filters.all")}</SelectItem>
            {providers.map((provider) => (
              <SelectItem key={provider} value={provider}>
                {provider}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} className="rounded-xl border" />
      ) : (
        <DataTable
          columns={columns}
          rows={data?.items}
          getRowId={(server) => server._id}
          loading={isPending}
          refreshing={isFetching && !isPending}
          sort={{ key: params.sortBy!, order: params.sortOrder! }}
          onSortChange={(sort) => set({ sort: sort.key, order: sort.order })}
          onRowClick={(server) => router.push(paths.server(server._id))}
          rowLabel={(server) => server.name}
          empty={<EmptyState icon={ServerOffIcon} title={t("infrastructure.servers.empty")} />}
          pagination={
            data && {
              page: data.page,
              pageSize: data.pageSize,
              total: data.total,
              totalPages: data.totalPages,
              onPageChange: (page) => set({ page }, { resetPage: false }),
            }
          }
        />
      )}
    </div>
  )
}
