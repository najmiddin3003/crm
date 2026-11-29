"use client"

import { BanIcon, DownloadIcon, MoreHorizontalIcon, PencilIcon, ReceiptIcon, SearchXIcon, XIcon } from "lucide-react"
import { useMemo } from "react"
import { toast } from "sonner"

import { useT } from "@/i18n/client"
import { useSession } from "@/modules/auth/components/session-gate"
import { DataTable, type DataTableColumn } from "@/shared/components/data-table"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { FilterSelect } from "@/shared/components/filter-select"
import { SearchInput } from "@/shared/components/search-input"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { pickEnum, pickPositiveInt, useQueryState } from "@/shared/hooks/use-query-state"
import { formatDate, formatDateTime } from "@/shared/lib/datetime"
import { formatCompactMoney } from "@/shared/lib/number"
import { Button } from "@/shared/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu"
import { Spinner } from "@/shared/ui/spinner"

import { useExportTransactions } from "../hooks/use-export-finance"
import { useTransactions, useTransactionTotals } from "../hooks/use-finance"
import { FINANCE_PERIODS, periodRange } from "../lib/periods"
import { PAYMENT_METHODS, categoriesFor } from "../schemas"
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type Transaction,
  type TransactionCategory,
  type TransactionListParams,
} from "../types"
import { TransactionAmount, TransactionStatusBadge } from "./finance-badges"

const PAGE_SIZES = [10, 20, 50]
const ALL_CATEGORIES: readonly TransactionCategory[] = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES]

interface TransactionsPanelProps {
  onEdit: (transaction: Transaction) => void
  onCancel: (transaction: Transaction) => void
}

/** G‘azna yozuvlari: qidiruv, davr va boshqa filtrlar, saralash, sahifalash (holat URL'da), CSV. */
export function TransactionsPanel({ onEdit, onCancel }: TransactionsPanelProps) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const { can } = useSession()
  const canManage = can("finance:manage")
  const { get, set } = useQueryState()

  const period = pickEnum(get("period"), FINANCE_PERIODS)
  const filters = useMemo<TransactionListParams>(() => {
    const type = pickEnum(get("type"), ["income", "expense"] as const)
    return {
      search: get("search"),
      type,
      category: pickEnum(get("category"), type ? categoriesFor(type) : ALL_CATEGORIES),
      method: pickEnum(get("method"), PAYMENT_METHODS),
      status: pickEnum(get("status"), ["active", "cancelled"] as const),
      range: period ? periodRange(period) : undefined,
    }
  }, [get, period])

  const params = useMemo<TransactionListParams>(() => {
    const pageSize = Number(get("size"))
    return {
      ...filters,
      sortBy: pickEnum(get("sort"), ["date", "amount"] as const) ?? "date",
      sortOrder: pickEnum(get("order"), ["asc", "desc"] as const) ?? "desc",
      page: pickPositiveInt(get("page"), 1),
      pageSize: PAGE_SIZES.includes(pageSize) ? pageSize : PAGE_SIZES[0],
    }
  }, [get, filters])

  const { data, isPending, isFetching, isError, error, refetch } = useTransactions(params)
  const totals = useTransactionTotals(filters, { enabled: filters.status !== "cancelled" })
  const exportCsv = useExportTransactions()
  const hasFilters = !!(filters.search || filters.type || filters.category || filters.method || filters.status || period)

  const columns = useMemo<DataTableColumn<Transaction>[]>(
    () => [
      {
        id: "date",
        header: t("finance.columns.date"),
        sortKey: "date",
        cell: (item) => <span className="whitespace-nowrap tabular-nums">{formatDate(item.date, "short")}</span>,
      },
      {
        id: "description",
        header: t("finance.columns.description"),
        cell: (item) => (
          <div className="min-w-0 max-w-80">
            <p className={item.status === "cancelled" ? "truncate text-muted-foreground" : "truncate font-medium"}>
              {item.description}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              <span className="md:hidden">{t(`enums.transactionCategory.${item.category}`)}</span>
              {item.centerName && (
                <>
                  <span className="md:hidden"> · </span>
                  {item.centerName}
                </>
              )}
            </p>
            {item.status === "cancelled" && item.cancelReason && (
              <p className="truncate text-xs text-destructive" title={`${item.cancelledByName} · ${formatDateTime(item.cancelledAt!)}`}>
                {t("finance.list.cancelledReason", { reason: item.cancelReason })}
              </p>
            )}
          </div>
        ),
      },
      {
        id: "category",
        header: t("finance.columns.category"),
        hideBelow: "md",
        cell: (item) => <span className="whitespace-nowrap">{t(`enums.transactionCategory.${item.category}`)}</span>,
      },
      {
        id: "method",
        header: t("finance.columns.method"),
        hideBelow: "lg",
        cell: (item) => <span className="whitespace-nowrap">{t(`enums.paymentMethod.${item.method}`)}</span>,
      },
      {
        id: "status",
        header: t("finance.columns.status"),
        hideBelow: "xl",
        cell: (item) => <TransactionStatusBadge status={item.status} />,
      },
      {
        id: "amount",
        header: t("finance.columns.amount"),
        sortKey: "amount",
        align: "right",
        cell: (item) => <TransactionAmount type={item.type} amount={item.amount} cancelled={item.status === "cancelled"} />,
      },
      ...(canManage
        ? [
            {
              id: "actions",
              header: <span className="sr-only">{t("finance.actions.menu")}</span>,
              align: "right" as const,
              className: "w-12",
              cell: (item: Transaction) =>
                item.status === "active" ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={`${t("finance.actions.menu")}: ${item.description}`}>
                        <MoreHorizontalIcon />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => onEdit(item)}>
                        <PencilIcon />
                        {t("finance.actions.edit")}
                      </DropdownMenuItem>
                      <DropdownMenuItem variant="destructive" onSelect={() => onCancel(item)}>
                        <BanIcon />
                        {t("finance.actions.cancel")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null,
            },
          ]
        : []),
    ],
    [t, canManage, onEdit, onCancel]
  )

  const onExport = () => {
    exportCsv.mutate(filters, {
      onSuccess: (count) => toast.success(t("finance.export.success", { count })),
      onError: (exportError) => toast.error(errorMessage(exportError)),
    })
  }

  const all = t("finance.filters.all")
  const categoryOptions = (filters.type ? categoriesFor(filters.type) : ALL_CATEGORIES).map((value) => ({
    value,
    label: t(`enums.transactionCategory.${value}`),
  }))

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <SearchInput
          value={filters.search ?? ""}
          placeholder={t("finance.searchPlaceholder")}
          onSearch={(search) => set({ search })}
          className="lg:max-w-xs"
        />
        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          <FilterSelect
            label={t("finance.filters.period")}
            allLabel={t("finance.periods.all")}
            value={period}
            options={FINANCE_PERIODS.filter((p) => p !== "all").map((value) => ({ value, label: t(`finance.periods.${value}`) }))}
            onChange={(next) => set({ period: next })}
            className="w-full sm:w-48"
          />
          <FilterSelect
            label={t("finance.filters.type")}
            allLabel={all}
            value={filters.type}
            options={(["income", "expense"] as const).map((value) => ({ value, label: t(`enums.transactionType.${value}`) }))}
            onChange={(type) => set({ type, category: undefined })}
            className="w-full sm:w-40"
          />
          <FilterSelect
            label={t("finance.filters.category")}
            allLabel={all}
            value={filters.category}
            options={categoryOptions}
            onChange={(category) => set({ category })}
            className="w-full sm:w-52"
          />
          <FilterSelect
            label={t("finance.filters.method")}
            allLabel={all}
            value={filters.method}
            options={PAYMENT_METHODS.map((value) => ({ value, label: t(`enums.paymentMethod.${value}`) }))}
            onChange={(method) => set({ method })}
            className="w-full sm:w-44"
          />
          <FilterSelect
            label={t("finance.filters.status")}
            allLabel={all}
            value={filters.status}
            options={(["active", "cancelled"] as const).map((value) => ({ value, label: t(`finance.status.${value}`) }))}
            onChange={(status) => set({ status })}
            className="w-full sm:w-48"
          />
          {hasFilters && (
            <Button
              variant="ghost"
              onClick={() =>
                set({ search: undefined, type: undefined, category: undefined, method: undefined, status: undefined, period: undefined })
              }
            >
              <XIcon />
              {t("finance.filters.clear")}
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {data && t("finance.list.count", { count: data.total })}
          {totals.data && filters.status !== "cancelled" && (
            <>
              {" · "}
              {t("finance.list.totals", {
                income: formatCompactMoney(totals.data.income),
                expense: formatCompactMoney(totals.data.expense),
              })}
            </>
          )}
        </p>
        <Button variant="outline" size="sm" onClick={onExport} disabled={exportCsv.isPending || !data?.total}>
          {exportCsv.isPending ? <Spinner /> : <DownloadIcon />}
          {exportCsv.isPending ? t("finance.export.exporting") : t("finance.export.transactions")}
        </Button>
      </div>

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} className="rounded-xl border" />
      ) : (
        <DataTable
          columns={columns}
          rows={data?.items}
          getRowId={(item) => item._id}
          loading={isPending}
          refreshing={isFetching && !isPending}
          sort={{ key: params.sortBy!, order: params.sortOrder! }}
          onSortChange={(sort) => set({ sort: sort.key, order: sort.order })}
          skeletonRows={params.pageSize}
          empty={
            hasFilters ? (
              <EmptyState
                icon={SearchXIcon}
                title={t("finance.list.emptyFilteredTitle")}
                description={t("finance.list.emptyFilteredDescription")}
              />
            ) : (
              <EmptyState icon={ReceiptIcon} title={t("finance.list.emptyTitle")} description={t("finance.list.emptyDescription")} />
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
