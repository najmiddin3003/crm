"use client"

import { Building2Icon, DownloadIcon, PlusIcon, SearchXIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo } from "react"
import { toast } from "sonner"

import { paths } from "@/config/routes"
import { useT } from "@/i18n/client"
import { Can } from "@/modules/auth/components/can"
import { useSession } from "@/modules/auth/components/session-gate"
import { DataTable } from "@/shared/components/data-table"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { PageHeader } from "@/shared/components/page-header"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { pickEnum, pickPositiveInt, useQueryState } from "@/shared/hooks/use-query-state"
import { Button } from "@/shared/ui/button"
import { Spinner } from "@/shared/ui/spinner"

import { useCenterColumns } from "../components/centers-columns"
import { CentersToolbar, type CenterFilterPatch } from "../components/centers-toolbar"
import { useCenterFilterOptions, useCenters } from "../hooks/use-centers"
import { useExportCenters } from "../hooks/use-export-centers"
import type { CenterListParams, CenterSortField } from "../types"

const PAGE_SIZES = [10, 20, 50]
const SORT_FIELDS: readonly CenterSortField[] = ["name", "city", "connectedAt", "serviceEndDate"]

/** Markazlar ro‘yxati. Barcha holat (qidiruv, filtr, saralash, sahifa) URL'da. */
export function CentersListView() {
  const t = useT()
  const router = useRouter()
  const errorMessage = useErrorMessage()
  const { can } = useSession()
  const showTechnical = can("centers:technical:view")
  const { get, set } = useQueryState()

  const params = useMemo<CenterListParams>(() => {
    const pageSize = Number(get("size"))
    return {
      search: get("search"),
      status: pickEnum(get("status"), ["active", "inactive"] as const),
      serviceState: pickEnum(get("service"), ["active", "expiring", "expired"] as const),
      city: get("city"),
      crmStatus: showTechnical
        ? pickEnum(get("crm"), ["online", "degraded", "offline", "maintenance", "pending"] as const)
        : undefined,
      serverId: showTechnical ? get("server") : undefined,
      sortBy: pickEnum(get("sort"), SORT_FIELDS) ?? "connectedAt",
      sortOrder: pickEnum(get("order"), ["asc", "desc"] as const) ?? "desc",
      page: pickPositiveInt(get("page"), 1),
      pageSize: PAGE_SIZES.includes(pageSize) ? pageSize : PAGE_SIZES[0],
    }
  }, [get, showTechnical])

  const { data, isPending, isFetching, isError, error, refetch } = useCenters(params)
  const filterOptions = useCenterFilterOptions()
  const exportCsv = useExportCenters()
  const columns = useCenterColumns()

  const hasFilters = !!(params.search || params.status || params.serviceState || params.city || params.crmStatus || params.serverId)

  const onFilterChange = (patch: CenterFilterPatch) => set(patch)

  const onExport = () => {
    // Eksport — joriy filtrlar bo‘yicha barcha sahifalar.
    exportCsv.mutate({ ...params, page: undefined, pageSize: undefined }, {
      onSuccess: (count) => toast.success(t("centers.export.success", { count })),
      onError: (exportError) => toast.error(errorMessage(exportError)),
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("centers.list.title")}
        description={data ? t("centers.list.descriptionCount", { count: data.total }) : t("centers.list.description")}
        actions={
          <>
            <Button variant="outline" onClick={onExport} disabled={exportCsv.isPending || !data?.total}>
              {exportCsv.isPending ? <Spinner /> : <DownloadIcon />}
              {exportCsv.isPending ? t("centers.export.exporting") : t("centers.export.button")}
            </Button>
            <Can permission="centers:create">
              <Button asChild>
                <Link href={paths.newCenter}>
                  <PlusIcon />
                  {t("centers.list.add")}
                </Link>
              </Button>
            </Can>
          </>
        }
      />

      <CentersToolbar
        params={params}
        options={filterOptions.data}
        showTechnical={showTechnical}
        onChange={onFilterChange}
      />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} className="rounded-xl border" />
      ) : (
        <DataTable
          columns={columns}
          rows={data?.items}
          getRowId={(center) => center._id}
          loading={isPending}
          refreshing={isFetching && !isPending}
          sort={{ key: params.sortBy!, order: params.sortOrder! }}
          onSortChange={(sort) => set({ sort: sort.key, order: sort.order })}
          onRowClick={(center) => router.push(paths.center(center._id))}
          rowLabel={(center) => center.name}
          skeletonRows={params.pageSize}
          empty={
            hasFilters ? (
              <EmptyState
                icon={SearchXIcon}
                title={t("centers.list.emptyFilteredTitle")}
                description={t("centers.list.emptyFilteredDescription")}
              />
            ) : (
              <EmptyState
                icon={Building2Icon}
                title={t("centers.list.emptyTitle")}
                description={t("centers.list.emptyDescription")}
              />
            )
          }
          pagination={
            data && {
              page: data.page,
              pageSize: data.pageSize,
              total: data.total,
              totalPages: data.totalPages,
              pageSizeOptions: PAGE_SIZES,
              onPageChange: (page) => set({ page }, { resetPage: false }),
              onPageSizeChange: (size) => set({ size }),
            }
          }
        />
      )}
    </div>
  )
}
