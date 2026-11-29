"use client"

import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon, InboxIcon } from "lucide-react"
import type { KeyboardEvent, ReactNode } from "react"

import { useT } from "@/i18n/client"
import type { SortOrder } from "@/services/core/types"
import { cn } from "@/shared/lib/utils"
import { Skeleton } from "@/shared/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table"

import { EmptyState } from "../empty-state"
import { DataTablePagination, type DataTablePaginationProps } from "./data-table-pagination"

export interface DataTableColumn<T> {
  id: string
  header: ReactNode
  cell: (row: T) => ReactNode
  /** Server tomonidagi saralash kaliti (service'ning `sortBy` qiymati). Bo‘lsa — sarlavha bosiladigan bo‘ladi. */
  sortKey?: string
  align?: "left" | "right" | "center"
  /** Kichik ekranlarda yashirish. */
  hideBelow?: "sm" | "md" | "lg" | "xl"
  className?: string
}

export interface DataTableSort {
  key: string
  order: SortOrder
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[]
  rows: T[] | undefined
  getRowId: (row: T) => string
  /** Birinchi yuklanish — skelet qatorlar. */
  loading?: boolean
  /** Oldingi ma’lumot ko‘rinib turgan holda yangi sahifa yuklanmoqda. */
  refreshing?: boolean
  sort?: DataTableSort
  onSortChange?: (sort: DataTableSort) => void
  onRowClick?: (row: T) => void
  /** Qator bosilganda ochiladigan sahifa nomi (ekran o‘quvchilar uchun). */
  rowLabel?: (row: T) => string
  empty?: ReactNode
  skeletonRows?: number
  pagination?: DataTablePaginationProps
  className?: string
}

const HIDE_BELOW: Record<NonNullable<DataTableColumn<unknown>["hideBelow"]>, string> = {
  sm: "hidden sm:table-cell",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
  xl: "hidden xl:table-cell",
}

const ALIGN = { left: "text-left", right: "text-right", center: "text-center" } as const

function columnClass<T>(column: DataTableColumn<T>) {
  return cn(column.hideBelow && HIDE_BELOW[column.hideBelow], ALIGN[column.align ?? "left"], column.className)
}

/**
 * Umumiy jadval. Saralash va sahifalash server (service) tomonida —
 * jadval faqat holatni ko‘rsatadi va o‘zgarishni xabar qiladi.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowId,
  loading = false,
  refreshing = false,
  sort,
  onSortChange,
  onRowClick,
  rowLabel,
  empty,
  skeletonRows = 5,
  pagination,
  className,
}: DataTableProps<T>) {
  const t = useT()
  const showSkeleton = loading && !rows

  const toggleSort = (key: string) => {
    if (!onSortChange) return
    const order: SortOrder = sort?.key === key && sort.order === "asc" ? "desc" : "asc"
    onSortChange({ key, order })
  }

  const onRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, row: T) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      onRowClick?.(row)
    }
  }

  return (
    <div className={cn("overflow-hidden rounded-xl border bg-card", className)}>
      <Table className={cn("transition-opacity", refreshing && "opacity-60")}>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            {columns.map((column) => {
              const sorted = column.sortKey && sort?.key === column.sortKey ? sort.order : undefined
              return (
                <TableHead
                  key={column.id}
                  className={cn("h-11 text-xs font-medium tracking-wide text-muted-foreground uppercase", columnClass(column))}
                  aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                >
                  {column.sortKey && onSortChange ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(column.sortKey!)}
                      className={cn(
                        "-mx-1 inline-flex items-center gap-1 rounded px-1 uppercase hover:text-foreground focus-visible:outline-2",
                        sorted && "text-foreground"
                      )}
                      aria-label={`${typeof column.header === "string" ? column.header : ""} — ${t(
                        sorted === "asc" ? "table.sortDescending" : "table.sortAscending"
                      )}`}
                    >
                      {column.header}
                      {sorted === "asc" ? (
                        <ArrowUpIcon className="size-3.5" />
                      ) : sorted === "desc" ? (
                        <ArrowDownIcon className="size-3.5" />
                      ) : (
                        <ArrowUpDownIcon className="size-3.5 opacity-50" />
                      )}
                    </button>
                  ) : (
                    column.header
                  )}
                </TableHead>
              )
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {showSkeleton &&
            Array.from({ length: skeletonRows }, (_, i) => (
              <TableRow key={`skeleton-${i}`} className="hover:bg-transparent">
                {columns.map((column) => (
                  <TableCell key={column.id} className={cn("py-3.5", columnClass(column))}>
                    <Skeleton className="h-4 w-full max-w-36" />
                  </TableCell>
                ))}
              </TableRow>
            ))}

          {!showSkeleton && rows?.length === 0 && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length} className="p-0">
                {empty ?? <EmptyState icon={InboxIcon} title={t("table.empty")} />}
              </TableCell>
            </TableRow>
          )}

          {rows?.map((row) => (
            <TableRow
              key={getRowId(row)}
              className={cn(onRowClick && "cursor-pointer focus-visible:bg-muted/50 focus-visible:outline-none")}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={onRowClick ? (event) => onRowKeyDown(event, row) : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              role={onRowClick ? "link" : undefined}
              aria-label={onRowClick && rowLabel ? rowLabel(row) : undefined}
            >
              {columns.map((column) => (
                <TableCell key={column.id} className={cn("py-3", columnClass(column))}>
                  {column.cell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {pagination && pagination.total > 0 && <DataTablePagination {...pagination} />}
    </div>
  )
}
