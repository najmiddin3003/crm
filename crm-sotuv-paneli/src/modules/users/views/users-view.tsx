"use client"

import { BanIcon, MailIcon, MoreHorizontalIcon, PencilIcon, SearchXIcon, UnlockIcon, UserPlusIcon, UsersIcon, XIcon } from "lucide-react"
import { useMemo, useState } from "react"
import { toast } from "sonner"

import { ROLES, type Role } from "@/config/rbac"
import { useT } from "@/i18n/client"
import { useSession } from "@/modules/auth/components/session-gate"
import { ConfirmDialog } from "@/shared/components/confirm-dialog"
import { DataTable, type DataTableColumn } from "@/shared/components/data-table"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { FilterSelect } from "@/shared/components/filter-select"
import { PageHeader } from "@/shared/components/page-header"
import { SearchInput } from "@/shared/components/search-input"
import { StatCard } from "@/shared/components/stat-card"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { pickEnum, pickPositiveInt, useQueryState } from "@/shared/hooks/use-query-state"
import { formatDateTime } from "@/shared/lib/datetime"
import { getInitials } from "@/shared/lib/strings"
import { Avatar, AvatarFallback } from "@/shared/ui/avatar"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu"

import { BlockUserDialog } from "../components/block-user-dialog"
import { StaffAccessCard } from "../components/staff-access-card"
import { StaffActivityCard } from "../components/staff-activity"
import { RoleBadge, UserStatusBadge } from "../components/user-badges"
import { UserFormDialog } from "../components/user-form-dialog"
import { useStaffAccess, useUnblockUser, useUsers } from "../hooks/use-users"
import { getUserStatus } from "../lib/status"
import { USER_STATUSES, type User, type UserListParams } from "../types"

const PAGE_SIZES = [10, 20, 50]

type DialogState = { kind: "form"; user?: User; key: number } | { kind: "block" | "unblock"; user: User; key: number } | null

/**
 * Xodimlar: direktor (va direktor huquq topshirgan IT xodimi).
 * O‘chirish yo‘q — faqat sabab bilan bloklash. Parol panelda yo‘q (backend beradi).
 */
export function UsersView() {
  const t = useT()
  const errorMessage = useErrorMessage()
  const { user: me, can } = useSession()
  const isDirector = can("users:delegate")
  const { get, set } = useQueryState()
  const [dialog, setDialog] = useState<DialogState>(null)
  const unblock = useUnblockUser()
  const access = useStaffAccess()

  const params = useMemo<UserListParams>(() => {
    const pageSize = Number(get("size"))
    return {
      search: get("search"),
      role: pickEnum(get("role"), ROLES),
      status: pickEnum(get("status"), USER_STATUSES),
      sortBy: pickEnum(get("sort"), ["fullName", "createdAt", "lastLoginAt"] as const) ?? "fullName",
      sortOrder: pickEnum(get("order"), ["asc", "desc"] as const) ?? "asc",
      page: pickPositiveInt(get("page"), 1),
      pageSize: PAGE_SIZES.includes(pageSize) ? pageSize : PAGE_SIZES[0],
    }
  }, [get])

  const { data, isPending, isFetching, isError, error, refetch } = useUsers(params)
  // Ko‘rsatkichlar uchun — filtrsiz ro‘yxat (xodimlar soni kichik).
  const all = useUsers({ pageSize: 100 })
  const counts = useMemo(() => {
    const items = all.data?.items ?? []
    return {
      total: items.length,
      active: items.filter((u) => getUserStatus(u) === "active").length,
      invited: items.filter((u) => getUserStatus(u) === "invited").length,
      blocked: items.filter((u) => getUserStatus(u) === "blocked").length,
    }
  }, [all.data])

  // Huquq topshirilgan IT xodimi direktor rolini bera olmaydi.
  const allowedRoles: readonly Role[] = isDirector ? ROLES : ROLES.filter((role) => role !== "director")
  const hasFilters = !!(params.search || params.role || params.status)
  const open = (state: Omit<NonNullable<DialogState>, "key">) => setDialog({ ...state, key: Date.now() } as DialogState)
  const close = (isOpen: boolean) => {
    if (!isOpen) setDialog(null)
  }

  const columns = useMemo<DataTableColumn<User>[]>(
    () => [
      {
        id: "name",
        header: t("users.columns.name"),
        sortKey: "fullName",
        cell: (user) => (
          <div className="flex min-w-0 items-center gap-3">
            <Avatar className="size-9">
              <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">{getInitials(user.fullName)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 max-w-64">
              <p className="flex items-center gap-2 truncate font-medium">
                <span className="truncate">{user.fullName}</span>
                {user._id === me._id && <span className="shrink-0 text-xs font-normal text-muted-foreground">({t("users.you")})</span>}
              </p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              {access.data?.delegatedTo === user._id && (
                <Badge variant="outline" className="mt-1 font-normal">
                  {t("users.accessBadge")}
                </Badge>
              )}
            </div>
          </div>
        ),
      },
      { id: "role", header: t("users.columns.role"), hideBelow: "sm", cell: (user) => <RoleBadge role={user.role} /> },
      {
        id: "phone",
        header: t("users.columns.phone"),
        hideBelow: "lg",
        cell: (user) => <span className="whitespace-nowrap tabular-nums">{user.phone}</span>,
      },
      {
        id: "status",
        header: t("users.columns.status"),
        cell: (user) => (
          <div className="min-w-0 max-w-48">
            <UserStatusBadge status={getUserStatus(user)} />
            {user.blockedReason && <p className="mt-1 truncate text-xs text-muted-foreground">{user.blockedReason}</p>}
          </div>
        ),
      },
      {
        id: "lastLogin",
        header: t("users.columns.lastLogin"),
        sortKey: "lastLoginAt",
        hideBelow: "md",
        cell: (user) =>
          user.lastLoginAt ? (
            <span className="whitespace-nowrap tabular-nums">{formatDateTime(user.lastLoginAt)}</span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <MailIcon className="size-3.5" aria-hidden />
              {t("users.columns.never")}
            </span>
          ),
      },
      {
        id: "actions",
        header: <span className="sr-only">{t("users.actions.menu")}</span>,
        align: "right",
        className: "w-12",
        // Huquq topshirilgan IT xodimi direktor hisoblariga tegolmaydi (service ham tekshiradi).
        cell: (user) =>
          isDirector || user.role !== "director" ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`${t("users.actions.menu")}: ${user.fullName}`}>
                  <MoreHorizontalIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => open({ kind: "form", user })}>
                  <PencilIcon />
                  {t("users.actions.edit")}
                </DropdownMenuItem>
                {user._id !== me._id &&
                  (user.isActive ? (
                    <DropdownMenuItem variant="destructive" onSelect={() => open({ kind: "block", user })}>
                      <BanIcon />
                      {t("users.actions.block")}
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem onSelect={() => open({ kind: "unblock", user })}>
                      <UnlockIcon />
                      {t("users.actions.unblock")}
                    </DropdownMenuItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null,
      },
    ],
    [t, me._id, isDirector, access.data?.delegatedTo]
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("users.title")}
        description={isDirector ? t("users.description") : t("users.descriptionDelegated")}
        actions={
          <Button onClick={() => open({ kind: "form" })}>
            <UserPlusIcon />
            {t("users.add")}
          </Button>
        }
      />

      <StaffAccessCard />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label={t("users.stats.total")} value={counts.total} icon={UsersIcon} loading={all.isPending} />
        <StatCard label={t("users.stats.active")} value={counts.active} icon={UsersIcon} tone="success" loading={all.isPending} />
        <StatCard label={t("users.stats.invited")} value={counts.invited} icon={MailIcon} tone="info" loading={all.isPending} />
        <StatCard label={t("users.stats.blocked")} value={counts.blocked} icon={BanIcon} tone="danger" loading={all.isPending} />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <SearchInput
          value={params.search ?? ""}
          placeholder={t("users.searchPlaceholder")}
          onSearch={(search) => set({ search })}
          className="lg:max-w-sm"
        />
        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          <FilterSelect
            label={t("users.filters.role")}
            allLabel={t("users.filters.all")}
            value={params.role}
            options={ROLES.map((value) => ({ value, label: t(`enums.role.${value}`) }))}
            onChange={(role) => set({ role })}
            className="w-full sm:w-56"
          />
          <FilterSelect
            label={t("users.filters.status")}
            allLabel={t("users.filters.all")}
            value={params.status}
            options={USER_STATUSES.map((value) => ({ value, label: t(`users.status.${value}`) }))}
            onChange={(status) => set({ status })}
            className="w-full sm:w-60"
          />
          {hasFilters && (
            <Button variant="ghost" onClick={() => set({ search: undefined, role: undefined, status: undefined })}>
              <XIcon />
              {t("users.filters.clear")}
            </Button>
          )}
        </div>
      </div>

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} className="rounded-xl border" />
      ) : (
        <DataTable
          columns={columns}
          rows={data?.items}
          getRowId={(user) => user._id}
          loading={isPending}
          refreshing={isFetching && !isPending}
          sort={{ key: params.sortBy!, order: params.sortOrder! }}
          onSortChange={(sort) => set({ sort: sort.key, order: sort.order })}
          skeletonRows={5}
          empty={
            <EmptyState
              icon={hasFilters ? SearchXIcon : UsersIcon}
              title={t("users.list.emptyTitle")}
              description={t("users.list.emptyDescription")}
            />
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

      <StaffActivityCard />

      {dialog?.kind === "form" && (
        <UserFormDialog
          key={dialog.key}
          user={dialog.user}
          open
          onOpenChange={close}
          roles={allowedRoles}
          isSelf={dialog.user?._id === me._id}
        />
      )}
      {dialog?.kind === "block" && <BlockUserDialog key={dialog.key} user={dialog.user} open onOpenChange={close} />}
      {dialog?.kind === "unblock" && (
        <ConfirmDialog
          open
          onOpenChange={close}
          title={t("users.unblock.title")}
          description={t("users.unblock.description", { name: dialog.user.fullName, reason: dialog.user.blockedReason ?? "—" })}
          confirmLabel={t("users.unblock.submit")}
          pending={unblock.isPending}
          onConfirm={() =>
            unblock.mutate(dialog.user._id, {
              onSuccess: (user) => {
                toast.success(t("users.unblock.done", { name: user.fullName }))
                setDialog(null)
              },
              onError: (unblockError) => toast.error(errorMessage(unblockError)),
            })
          }
        />
      )}
    </div>
  )
}
