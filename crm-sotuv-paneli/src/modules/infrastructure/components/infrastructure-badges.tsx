"use client"

import { useT } from "@/i18n/client"
import { StatusBadge, type StatusTone } from "@/shared/components/status-badge"

import type { DnsStatus, ServerStatus, TaskStatus, TaskType } from "../types"

export const SERVER_STATUS_TONE: Record<ServerStatus, StatusTone> = {
  online: "success",
  warning: "warning",
  offline: "danger",
  maintenance: "info",
}
export const DNS_STATUS_TONE: Record<DnsStatus, StatusTone> = { ok: "success", error: "danger", pending: "neutral" }
export const TASK_STATUS_TONE: Record<TaskStatus, StatusTone> = { todo: "neutral", in_progress: "info", done: "success" }

export function ServerStatusBadge({ status }: { status: ServerStatus }) {
  const t = useT()
  return (
    <StatusBadge tone={SERVER_STATUS_TONE[status]} pulse={status === "offline"}>
      {t(`enums.serverStatus.${status}`)}
    </StatusBadge>
  )
}

export function DnsStatusBadge({ status }: { status: DnsStatus }) {
  const t = useT()
  return <StatusBadge tone={DNS_STATUS_TONE[status]}>{t(`enums.dnsStatus.${status}`)}</StatusBadge>
}

export const TASK_TYPE_TONE: Record<TaskType, StatusTone> = { setup: "primary", renewal: "warning", incident: "danger" }

export function TaskTypeBadge({ type }: { type: TaskType }) {
  const t = useT()
  return (
    <StatusBadge tone={TASK_TYPE_TONE[type]} dot={false}>
      {t(`enums.taskType.${type}`)}
    </StatusBadge>
  )
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const t = useT()
  return <StatusBadge tone={TASK_STATUS_TONE[status]}>{t(`enums.taskStatus.${status}`)}</StatusBadge>
}
