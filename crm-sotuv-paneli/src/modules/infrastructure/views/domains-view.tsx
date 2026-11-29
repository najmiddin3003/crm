"use client"

import { GlobeIcon } from "lucide-react"
import Link from "next/link"
import { useMemo } from "react"
import { toast } from "sonner"

import { paths } from "@/config/routes"
import { useT } from "@/i18n/client"
import { usePermission } from "@/modules/auth/components/can"
import { DomainHealthBadge, SslStatusBadge } from "@/modules/centers/components/center-badges"
import type { SslStatus } from "@/modules/centers/types"
import { DataTable, type DataTableColumn } from "@/shared/components/data-table"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { PageHeader } from "@/shared/components/page-header"
import { SearchInput } from "@/shared/components/search-input"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { pickEnum, pickPositiveInt, useQueryState } from "@/shared/hooks/use-query-state"
import { calendarDaysUntil, formatDate } from "@/shared/lib/datetime"
import { Label } from "@/shared/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select"
import { Switch } from "@/shared/ui/switch"

import { DnsStatusBadge } from "../components/infrastructure-badges"
import { useDomains, useUpdateDomain } from "../hooks/use-infrastructure"
import { getDomainHealth } from "../lib/expiry"
import type { DnsStatus, Domain, DomainListParams, DomainSortField } from "../types"

const ALL = "all"
const DNS: DnsStatus[] = ["ok", "error", "pending"]
const SSL: SslStatus[] = ["valid", "expiring", "expired"]
const SORT_FIELDS: readonly DomainSortField[] = ["name", "expiresAt", "sslExpiresAt"]

function DaysLeft({ date }: { date: string }) {
  const t = useT()
  const days = calendarDaysUntil(date)
  return (
    <span className="text-xs whitespace-nowrap text-muted-foreground">
      {formatDate(date, "short")} · {days >= 0 ? t("centers.daysLeft", { count: days }) : t("centers.daysOverdue", { count: -days })}
    </span>
  )
}

export function DomainsView() {
  const t = useT()
  const errorMessage = useErrorMessage()
  const canManage = usePermission("infrastructure:manage")
  const updateDomain = useUpdateDomain()
  const { get, set } = useQueryState()

  const params = useMemo<DomainListParams>(
    () => ({
      search: get("search"),
      dnsStatus: pickEnum(get("dns"), DNS),
      sslStatus: pickEnum(get("ssl"), SSL),
      expiringWithinDays: get("expiring") === "1" ? 30 : undefined,
      sortBy: pickEnum(get("sort"), SORT_FIELDS) ?? "expiresAt",
      sortOrder: pickEnum(get("order"), ["asc", "desc"] as const) ?? "asc",
      page: pickPositiveInt(get("page"), 1),
      pageSize: 20,
    }),
    [get]
  )
  const { data, isPending, isFetching, isError, error, refetch } = useDomains(params)

  const toggleAutoRenew = (domain: Domain, autoRenew: boolean) =>
    updateDomain.mutate(
      { id: domain._id, input: { autoRenew } },
      {
        onSuccess: () =>
          toast.success(t(autoRenew ? "infrastructure.domains.autoRenewOn" : "infrastructure.domains.autoRenewOff", { domain: domain.name })),
        onError: (mutationError) => toast.error(errorMessage(mutationError)),
      }
    )

  const columns = useMemo<DataTableColumn<Domain>[]>(
    () => [
      {
        id: "domain",
        header: t("infrastructure.domains.columns.domain"),
        sortKey: "name",
        cell: (domain) => (
          <div className="min-w-0">
            <p className="truncate font-mono font-medium">{domain.name}</p>
            {domain.centerId && domain.centerName && (
              <Link href={paths.center(domain.centerId)} className="truncate text-xs text-muted-foreground hover:underline">
                {domain.centerName}
              </Link>
            )}
          </div>
        ),
      },
      { id: "registrar", header: t("infrastructure.domains.columns.registrar"), hideBelow: "xl", cell: (d) => d.registrar },
      {
        id: "expires",
        header: t("infrastructure.domains.columns.expires"),
        sortKey: "expiresAt",
        cell: (domain) => (
          <div className="flex flex-col items-start gap-1">
            <DomainHealthBadge health={getDomainHealth(domain)} />
            <DaysLeft date={domain.expiresAt} />
          </div>
        ),
      },
      {
        id: "ssl",
        header: t("infrastructure.domains.columns.ssl"),
        sortKey: "sslExpiresAt",
        hideBelow: "sm",
        cell: (domain) => (
          <div className="flex flex-col items-start gap-1">
            <SslStatusBadge status={domain.ssl.status} />
            <DaysLeft date={domain.ssl.expiresAt} />
          </div>
        ),
      },
      {
        id: "dns",
        header: t("infrastructure.domains.columns.dns"),
        hideBelow: "md",
        cell: (domain) => <DnsStatusBadge status={domain.dnsStatus} />,
      },
      {
        id: "autoRenew",
        header: t("infrastructure.domains.columns.autoRenew"),
        hideBelow: "lg",
        align: "center",
        cell: (domain) => (
          <Switch
            checked={domain.autoRenew}
            disabled={!canManage || (updateDomain.isPending && updateDomain.variables?.id === domain._id)}
            onCheckedChange={(checked) => toggleAutoRenew(domain, checked)}
            aria-label={t("infrastructure.domains.autoRenewLabel", { domain: domain.name })}
          />
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toggleAutoRenew har renderda yangi, lekin faqat mutatsiya holatiga bog‘liq
    [t, canManage, updateDomain.isPending, updateDomain.variables]
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("infrastructure.domains.title")}
        description={data ? t("infrastructure.domains.description", { count: data.total }) : undefined}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <SearchInput
          value={params.search ?? ""}
          placeholder={t("infrastructure.domains.searchPlaceholder")}
          onSearch={(search) => set({ search })}
          className="lg:max-w-sm"
        />
        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Select value={params.dnsStatus ?? ALL} onValueChange={(value) => set({ dns: value === ALL ? undefined : value })}>
            <SelectTrigger className="w-full sm:w-40" aria-label={t("infrastructure.domains.filters.dns")}>
              <span className="text-muted-foreground">{t("infrastructure.domains.filters.dns")}:</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("centers.filters.all")}</SelectItem>
              {DNS.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`enums.dnsStatus.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={params.sslStatus ?? ALL} onValueChange={(value) => set({ ssl: value === ALL ? undefined : value })}>
            <SelectTrigger className="w-full sm:w-56" aria-label={t("infrastructure.domains.filters.ssl")}>
              <span className="text-muted-foreground">{t("infrastructure.domains.filters.ssl")}:</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("centers.filters.all")}</SelectItem>
              {SSL.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`enums.sslStatus.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2 py-1 sm:px-2">
            <Switch
              id="domains-expiring"
              checked={!!params.expiringWithinDays}
              onCheckedChange={(checked) => set({ expiring: checked ? "1" : undefined })}
            />
            <Label htmlFor="domains-expiring" className="font-normal">
              {t("infrastructure.domains.expiringOnly")}
            </Label>
          </div>
        </div>
      </div>

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} className="rounded-xl border" />
      ) : (
        <DataTable
          columns={columns}
          rows={data?.items}
          getRowId={(domain) => domain._id}
          loading={isPending}
          refreshing={isFetching && !isPending}
          sort={{ key: params.sortBy!, order: params.sortOrder! }}
          onSortChange={(sort) => set({ sort: sort.key, order: sort.order })}
          empty={<EmptyState icon={GlobeIcon} title={t("infrastructure.domains.empty")} />}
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
