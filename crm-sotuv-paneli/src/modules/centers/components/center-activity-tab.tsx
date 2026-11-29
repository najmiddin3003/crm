"use client"

import {
  CalendarPlusIcon,
  HistoryIcon,
  PencilIcon,
  PlusCircleIcon,
  PowerIcon,
  ServerIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react"

import { useT } from "@/i18n/client"
import { EmptyState } from "@/shared/components/empty-state"
import { ErrorState } from "@/shared/components/error-state"
import { formatDate, formatDateTime } from "@/shared/lib/datetime"
import { cn } from "@/shared/lib/utils"
import { Card, CardContent } from "@/shared/ui/card"
import { Skeleton } from "@/shared/ui/skeleton"

import { useCenterActivity } from "../hooks/use-centers"
import type { CenterActivity, CenterActivityKind } from "../types"

const KIND_ICON: Record<CenterActivityKind, LucideIcon> = {
  created: PlusCircleIcon,
  status_changed: PowerIcon,
  service_extended: CalendarPlusIcon,
  info_updated: PencilIcon,
  technical_updated: WrenchIcon,
  server_changed: ServerIcon,
}

function useActivityText() {
  const t = useT()
  return (item: CenterActivity) => {
    if (item.kind === "status_changed") {
      return item.params.status === "inactive"
        ? t("activity.center.status_inactive", { reason: item.params.reason ?? "—" })
        : t("activity.center.status_active")
    }
    const params = item.params.endDate ? { ...item.params, endDate: formatDate(item.params.endDate) } : item.params
    return t(`activity.center.${item.kind}`, params)
  }
}

export function CenterActivityTab({ centerId }: { centerId: string }) {
  const t = useT()
  const text = useActivityText()
  const { data, isPending, isError, error, refetch } = useCenterActivity(centerId)

  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} className="rounded-xl border" />

  return (
    <Card>
      <CardContent>
        {isPending ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !data?.length ? (
          <EmptyState icon={HistoryIcon} title={t("centers.detail.activityEmpty")} />
        ) : (
          <ol className="relative space-y-6">
            {data.map((item, index) => {
              const Icon = KIND_ICON[item.kind]
              return (
                <li key={item._id} className="relative flex gap-4">
                  {index < data.length - 1 && (
                    <span className="absolute top-9 bottom-[-1.5rem] left-[1.0625rem] w-px bg-border" aria-hidden />
                  )}
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-full border bg-background",
                      item.category === "technical" ? "text-info" : "text-primary"
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 pt-1.5">
                    <p className="text-sm font-medium text-pretty">{text(item)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.actorName} · {formatDateTime(item.createdAt)}
                    </p>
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
