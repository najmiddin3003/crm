"use client"

import { EyeIcon, KanbanIcon, ListIcon, PlusIcon, SearchXIcon, TargetIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo } from "react"

import { paths, ROUTES } from "@/config/routes"
import { useT } from "@/i18n/client"
import { Can } from "@/modules/auth/components/can"
import { useSession } from "@/modules/auth/components/session-gate"
import { useUsers } from "@/modules/users/hooks/use-users"
import { DataTable } from "@/shared/components/data-table"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { PageHeader } from "@/shared/components/page-header"
import { pickEnum, pickPositiveInt, useQueryState } from "@/shared/hooks/use-query-state"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Skeleton } from "@/shared/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs"

import { useLeadColumns } from "../components/leads-columns"
import { LeadsBoard } from "../components/leads-board"
import { LeadsToolbar, type LeadFilterPatch } from "../components/leads-toolbar"
import { useStageMover } from "../components/stage-dialogs"
import { useLeads } from "../hooks/use-sales"
import { LEAD_SOURCES } from "../schemas"
import { LEAD_STAGES, type Lead, type LeadListParams, type LeadSortField, type LeadStage } from "../types"

const VIEWS = ["board", "list"] as const
type SalesViewMode = (typeof VIEWS)[number]
const PAGE_SIZES = [10, 20, 50]
const SORT_FIELDS: readonly LeadSortField[] = ["createdAt", "stageChangedAt", "centerName", "dealAmount", "nextActionDueAt"]
/** Doskada bir yo‘la ko‘rsatiladigan lidlar (service limiti — 100). */
const BOARD_LIMIT = 100

/**
 * Sotuv bo‘limi: lidlar doskasi (sudrab tashlash) va ro‘yxat.
 * Menejer — faqat o‘z lidlari va ularni boshqaradi; direktor — barchasini faqat ko‘radi.
 * Ko‘rinish, filtr, saralash va sahifa — URL'da.
 */
export function SalesView() {
  const t = useT()
  const router = useRouter()
  const { can } = useSession()
  const canManage = can("leads:manage:own")
  const showManager = can("leads:view:all")
  const { get, set } = useQueryState()
  const view: SalesViewMode = pickEnum(get("view"), VIEWS) ?? "board"

  const managers = useUsers({ role: "sales", pageSize: 100, sortBy: "fullName", sortOrder: "asc" }, { enabled: showManager })

  const filters = useMemo<LeadListParams>(
    () => ({
      search: get("search"),
      source: pickEnum(get("source"), LEAD_SOURCES),
      managerId: showManager ? get("manager") : undefined,
    }),
    [get, showManager]
  )

  const listParams = useMemo<LeadListParams>(() => {
    const pageSize = Number(get("size"))
    return {
      ...filters,
      stage: pickEnum(get("stage"), LEAD_STAGES),
      sortBy: pickEnum(get("sort"), SORT_FIELDS) ?? "stageChangedAt",
      sortOrder: pickEnum(get("order"), ["asc", "desc"] as const) ?? "desc",
      page: pickPositiveInt(get("page"), 1),
      pageSize: PAGE_SIZES.includes(pageSize) ? pageSize : PAGE_SIZES[0],
    }
  }, [get, filters])

  const boardParams = useMemo<LeadListParams>(
    () => ({ ...filters, sortBy: "stageChangedAt", sortOrder: "desc", pageSize: BOARD_LIMIT }),
    [filters]
  )

  const board = useLeads(boardParams, { enabled: view === "board" })
  const list = useLeads(listParams, { enabled: view === "list" })
  const mover = useStageMover()
  const columns = useLeadColumns(showManager)

  const hasFilters = !!(filters.search || filters.source || filters.managerId || (view === "list" && listParams.stage))
  const active = view === "board" ? board : list

  const onFilterChange = (patch: LeadFilterPatch) => set(patch)
  const listHref = (stage: LeadStage) => {
    const query = new URLSearchParams({ view: "list", stage })
    if (filters.search) query.set("search", filters.search)
    if (filters.source) query.set("source", filters.source)
    if (filters.managerId) query.set("manager", filters.managerId)
    return `${ROUTES.sales}?${query.toString()}`
  }

  const empty = hasFilters ? (
    <EmptyState
      icon={SearchXIcon}
      title={t("sales.list.emptyFilteredTitle")}
      description={t("sales.list.emptyFilteredDescription")}
    />
  ) : (
    <EmptyState
      icon={TargetIcon}
      title={t("sales.list.emptyTitle")}
      description={canManage ? t("sales.list.emptyDescription") : t("sales.list.emptyDescriptionReadOnly")}
    />
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("sales.title")}
        description={
          active.data
            ? `${canManage ? t("sales.description") : t("sales.descriptionReadOnly")} · ${t("sales.list.count", { count: active.data.total })}`
            : canManage
              ? t("sales.description")
              : t("sales.descriptionReadOnly")
        }
        actions={
          <Can permission="leads:manage:own">
            <Button asChild>
              <Link href={paths.newLead}>
                <PlusIcon />
                {t("sales.addLead")}
              </Link>
            </Button>
          </Can>
        }
      />

      <Tabs
        value={view}
        onValueChange={(next) => set({ view: next === "board" ? undefined : next, stage: undefined, page: undefined })}
        className="gap-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="board">
              <KanbanIcon />
              {t("sales.views.board")}
            </TabsTrigger>
            <TabsTrigger value="list">
              <ListIcon />
              {t("sales.views.list")}
            </TabsTrigger>
          </TabsList>
          {view === "board" &&
            (canManage ? (
              <p className="hidden text-sm text-muted-foreground md:block">{t("sales.board.dragHint")}</p>
            ) : (
              <Badge variant="outline" className="gap-1.5 font-normal">
                <EyeIcon aria-hidden />
                {t("sales.board.readOnly")}
              </Badge>
            ))}
        </div>

        <LeadsToolbar
          params={view === "list" ? listParams : filters}
          managers={showManager ? managers.data?.items.map((user) => ({ value: user._id, label: user.fullName })) : undefined}
          showStage={view === "list"}
          onChange={onFilterChange}
        />

        <TabsContent value="board">
          {board.isError ? (
            <ErrorState error={board.error} onRetry={() => void board.refetch()} className="rounded-xl border" />
          ) : board.isPending ? (
            <BoardSkeleton />
          ) : board.data.total === 0 ? (
            <div className="rounded-xl border">{empty}</div>
          ) : (
            <div className="space-y-3">
              {board.data.total > board.data.items.length && (
                <p className="text-sm text-muted-foreground">
                  {t("sales.list.truncated", { shown: board.data.items.length, total: board.data.total })}
                </p>
              )}
              <LeadsBoard
                leads={board.data.items}
                canManage={canManage}
                showManager={showManager}
                onMove={mover.request}
                listHref={listHref}
              />
            </div>
          )}
        </TabsContent>

        <TabsContent value="list">
          {list.isError ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} className="rounded-xl border" />
          ) : (
            <DataTable<Lead>
              columns={columns}
              rows={list.data?.items}
              getRowId={(lead) => lead._id}
              loading={list.isPending}
              refreshing={list.isFetching && !list.isPending}
              sort={{ key: listParams.sortBy!, order: listParams.sortOrder! }}
              onSortChange={(sort) => set({ sort: sort.key, order: sort.order })}
              onRowClick={(lead) => router.push(paths.lead(lead._id))}
              rowLabel={(lead) => lead.centerName}
              skeletonRows={listParams.pageSize}
              empty={empty}
              pagination={
                list.data && {
                  page: list.data.page,
                  pageSize: list.data.pageSize,
                  total: list.data.total,
                  totalPages: list.data.totalPages,
                  pageSizeOptions: PAGE_SIZES,
                  onPageChange: (page) => set({ page }, { resetPage: false }),
                  onPageSizeChange: (size) => set({ size }),
                }
              }
            />
          )}
        </TabsContent>
      </Tabs>

      {mover.dialogs}
    </div>
  )
}

function BoardSkeleton() {
  return (
    <div className="flex gap-3 overflow-hidden" aria-busy>
      {LEAD_STAGES.map((stage) => (
        <div key={stage} className="flex-[1_0_16rem] space-y-3 rounded-xl bg-muted/50 p-3">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ))}
    </div>
  )
}
