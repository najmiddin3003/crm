"use client"

import { CheckIcon, PlayIcon, RotateCcwIcon } from "lucide-react"
import Link from "next/link"
import { useMemo } from "react"
import { toast } from "sonner"

import { paths } from "@/config/routes"
import { useT } from "@/i18n/client"
import { usePermission } from "@/modules/auth/components/can"
import { ErrorState } from "@/shared/components/error-state"
import { PageHeader } from "@/shared/components/page-header"
import { useErrorMessage } from "@/shared/hooks/use-error-message"
import { pickEnum, useQueryState } from "@/shared/hooks/use-query-state"
import { calendarDaysUntil, formatDate, formatRelativeDays } from "@/shared/lib/datetime"
import { cn } from "@/shared/lib/utils"
import { Badge } from "@/shared/ui/badge"
import { Button } from "@/shared/ui/button"
import { Card, CardContent } from "@/shared/ui/card"
import { Skeleton } from "@/shared/ui/skeleton"

import { TaskStatusBadge, TaskTypeBadge } from "../components/infrastructure-badges"
import { useItTasks, useSetTaskStatus } from "../hooks/use-infrastructure"
import type { ItTask, TaskStatus, TaskType } from "../types"

const COLUMNS: TaskStatus[] = ["todo", "in_progress", "done"]
const TYPES: TaskType[] = ["setup", "renewal", "incident"]
/** Bajarilganlardan faqat oxirgilari ko‘rsatiladi. */
const DONE_LIMIT = 8

const NEXT_ACTION: Record<TaskStatus, { status: TaskStatus; key: "start" | "complete" | "reopen"; icon: typeof PlayIcon }> = {
  todo: { status: "in_progress", key: "start", icon: PlayIcon },
  in_progress: { status: "done", key: "complete", icon: CheckIcon },
  done: { status: "todo", key: "reopen", icon: RotateCcwIcon },
}

function TaskCard({ task, canManage }: { task: ItTask; canManage: boolean }) {
  const t = useT()
  const errorMessage = useErrorMessage()
  const setStatus = useSetTaskStatus()
  const overdue = task.status !== "done" && task.dueDate !== null && calendarDaysUntil(task.dueDate) < 0
  const next = NEXT_ACTION[task.status]
  const Icon = next.icon

  return (
    <Card className={cn("gap-3 py-4", task.status === "done" && "opacity-75")}>
      <CardContent className="space-y-3 px-4">
        <div className="flex items-start justify-between gap-2">
          <TaskTypeBadge type={task.type} />
          {overdue && (
            <Badge variant="outline" className="border-destructive/30 text-destructive">
              {t("infrastructure.tasks.overdue")}
            </Badge>
          )}
        </div>
        <p className="text-sm font-medium text-pretty">{task.title}</p>
        <div className="space-y-1 text-xs text-muted-foreground">
          {task.centerId ? (
            <Link href={paths.center(task.centerId)} className="hover:text-foreground hover:underline">
              {task.centerName}
            </Link>
          ) : (
            <p>{t("infrastructure.tasks.noCenter")}</p>
          )}
          {task.dueDate && (
            <p className={cn(overdue && "font-medium text-destructive")}>
              {t("infrastructure.tasks.due", { date: formatDate(task.dueDate) })} · {formatRelativeDays(task.dueDate)}
            </p>
          )}
        </div>
        {canManage && (
          <Button
            variant={task.status === "done" ? "ghost" : "outline"}
            size="sm"
            className="w-full"
            disabled={setStatus.isPending}
            onClick={() =>
              setStatus.mutate(
                { id: task._id, status: next.status },
                {
                  onSuccess: () => toast.success(t("infrastructure.tasks.moved", { status: t(`enums.taskStatus.${next.status}`) })),
                  onError: (error) => toast.error(errorMessage(error)),
                }
              )
            }
          >
            <Icon />
            {t(`infrastructure.tasks.actions.${next.key}`)}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

export function TasksView() {
  const t = useT()
  const canManage = usePermission("infrastructure:manage")
  const { get, set } = useQueryState()
  const type = pickEnum(get("type"), TYPES)
  const { data, isPending, isError, error, refetch } = useItTasks({ type, pageSize: 100 })

  const grouped = useMemo(() => {
    const groups: Record<TaskStatus, ItTask[]> = { todo: [], in_progress: [], done: [] }
    for (const task of data?.items ?? []) groups[task.status].push(task)
    groups.done = groups.done.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, DONE_LIMIT)
    return groups
  }, [data])

  return (
    <div className="space-y-6">
      <PageHeader title={t("infrastructure.tasks.title")} description={t("infrastructure.tasks.description")} />

      <div role="group" aria-label={t("infrastructure.tasks.title")} className="flex flex-wrap gap-2">
        {[undefined, ...TYPES].map((value) => (
          <Button
            key={value ?? "all"}
            size="sm"
            variant={type === value ? "default" : "outline"}
            aria-pressed={type === value}
            onClick={() => set({ type: value }, { resetPage: false })}
          >
            {value ? t(`enums.taskType.${value}`) : t("infrastructure.tasks.all")}
          </Button>
        ))}
      </div>

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} className="rounded-xl border" />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {COLUMNS.map((status) => (
            <section key={status} aria-labelledby={`tasks-${status}`} className="min-w-0 space-y-3 rounded-xl bg-muted/50 p-3">
              <h2 id={`tasks-${status}`} className="flex items-center justify-between px-1">
                <TaskStatusBadge status={status} />
                <span className="text-sm text-muted-foreground tabular-nums">{isPending ? "…" : grouped[status].length}</span>
              </h2>
              {isPending ? (
                <Skeleton className="h-32" />
              ) : grouped[status].length === 0 ? (
                <p className="px-1 py-6 text-center text-sm text-muted-foreground">{t("infrastructure.tasks.empty")}</p>
              ) : (
                grouped[status].map((task) => <TaskCard key={task._id} task={task} canManage={canManage} />)
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
