"use client"

import {
  BanIcon,
  HistoryIcon,
  KeyRoundIcon,
  PencilIcon,
  RefreshCwIcon,
  ShieldOffIcon,
  UnlockIcon,
  UserPlusIcon,
  type LucideIcon,
} from "lucide-react"

import type { Role } from "@/config/rbac"
import { useT } from "@/i18n/client"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { formatDateTime } from "@/shared/lib/datetime"
import { cn } from "@/shared/lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card"
import { Skeleton } from "@/shared/ui/skeleton"

import { useStaffActivity } from "../hooks/use-users"
import type { StaffActivity, StaffActivityKind } from "../types"

const KIND_ICON: Record<StaffActivityKind, LucideIcon> = {
  created: UserPlusIcon,
  updated: PencilIcon,
  role_changed: RefreshCwIcon,
  blocked: BanIcon,
  unblocked: UnlockIcon,
  access_granted: KeyRoundIcon,
  access_revoked: ShieldOffIcon,
}

/** Xodimlar bo‘yicha so‘nggi o‘zgarishlar: kim, kimni, nima qildi. */
export function StaffActivityCard({ className }: { className?: string }) {
  const t = useT()
  const { data, isPending, isError, error, refetch } = useStaffActivity(15)

  const text = (item: StaffActivity) => {
    const role = (value: string | undefined) => (value ? t(`enums.role.${value as Role}`) : "")
    const base = { actor: item.actorName, target: item.targetName }
    switch (item.kind) {
      case "created":
        return t("users.activity.created", { ...base, role: role(item.params.role) })
      case "role_changed":
        return t("users.activity.role_changed", { ...base, from: role(item.params.from), to: role(item.params.to) })
      case "blocked":
        return t("users.activity.blocked", { ...base, reason: item.params.reason ?? "" })
      case "access_revoked":
        return item.params.auto ? t("users.activity.access_revoked_auto", base) : t("users.activity.access_revoked", base)
      default:
        return t(`users.activity.${item.kind}`, base)
    }
  }

  return (
    <Card className={cn("min-w-0", className)}>
      <CardHeader>
        <CardTitle>{t("users.activity.title")}</CardTitle>
      </CardHeader>
      <CardContent>
        {isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : isPending ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : data.length === 0 ? (
          <EmptyState icon={HistoryIcon} title={t("users.activity.empty")} className="py-6" />
        ) : (
          <ol className="space-y-4">
            {data.map((item) => {
              const Icon = KIND_ICON[item.kind]
              return (
                <li key={item._id} className="flex gap-3">
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-full border bg-background",
                      item.kind === "blocked" ? "text-destructive" : "text-primary"
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm text-pretty break-words">{text(item)}</p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</p>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  )
}
