"use client"

import { BellIcon, BellOffIcon, CheckCheckIcon, CircleAlertIcon, InfoIcon, TriangleAlertIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { useT } from "@/i18n/client"
import { formatRelativeDays } from "@/shared/lib/datetime"
import { cn } from "@/shared/lib/utils"
import { EmptyState } from "@/shared/components/empty-state"
import { Button } from "@/shared/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover"
import { Skeleton } from "@/shared/ui/skeleton"

import { useMarkAllNotificationsRead, useMarkNotificationsRead, useNotifications } from "../hooks/use-notifications"
import type { AppNotification, NotificationSeverity } from "../types"

const SEVERITY_STYLE: Record<NotificationSeverity, { icon: typeof InfoIcon; className: string }> = {
  critical: { icon: CircleAlertIcon, className: "bg-destructive/10 text-destructive" },
  warning: { icon: TriangleAlertIcon, className: "bg-warning/10 text-warning" },
  info: { icon: InfoIcon, className: "bg-info/10 text-info" },
}

export function NotificationBell() {
  const t = useT()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const { data, isPending } = useNotifications()
  const markRead = useMarkNotificationsRead()
  const markAllRead = useMarkAllNotificationsRead()
  const unread = data?.unreadCount ?? 0

  const openNotification = (notification: AppNotification) => {
    if (!notification.read) markRead.mutate([notification.id])
    setOpen(false)
    router.push(notification.href)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={
            unread > 0 ? `${t("notifications.open")} — ${t("notifications.unreadCount", { count: unread })}` : t("notifications.open")
          }
        >
          <BellIcon />
          {unread > 0 && (
            <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-none font-semibold text-white tabular-nums">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <div>
            <p className="text-sm font-semibold">{t("notifications.title")}</p>
            {unread > 0 && (
              <p className="text-xs text-muted-foreground">{t("notifications.unreadCount", { count: unread })}</p>
            )}
          </div>
          {unread > 0 && (
            <Button variant="ghost" size="xs" onClick={() => markAllRead.mutate()}>
              <CheckCheckIcon />
              {t("notifications.markAllRead")}
            </Button>
          )}
        </div>

        {isPending ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !data?.items.length ? (
          <EmptyState
            icon={BellOffIcon}
            title={t("notifications.empty")}
            description={t("notifications.emptyDescription")}
            className="py-8 md:py-8"
          />
        ) : (
          <div className="max-h-[min(26rem,70svh)] overflow-y-auto overscroll-contain">
            <ul className="divide-y">
              {data.items.map((notification) => {
                const { icon: Icon, className } = SEVERITY_STYLE[notification.severity]
                return (
                  <li key={notification.id}>
                    <button
                      type="button"
                      onClick={() => openNotification(notification)}
                      className={cn(
                        "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none",
                        !notification.read && "bg-primary/[0.03]"
                      )}
                    >
                      <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", className)}>
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1 space-y-1">
                        <span className={cn("block text-sm leading-snug", !notification.read && "font-medium")}>
                          {t(`notifications.kinds.${notification.kind}`, notification.params)}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {formatRelativeDays(notification.createdAt)}
                        </span>
                      </span>
                      {!notification.read && (
                        <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-hidden />
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
