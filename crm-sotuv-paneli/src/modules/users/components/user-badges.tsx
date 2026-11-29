"use client"

import { useT } from "@/i18n/client"
import { StatusBadge, type StatusTone } from "@/shared/components/status-badge"

import type { Role, UserStatus } from "../types"

const ROLE_TONE: Record<Role, StatusTone> = { director: "primary", it: "info", sales: "success" }
const STATUS_TONE: Record<UserStatus, StatusTone> = { active: "success", invited: "info", blocked: "danger" }

export function RoleBadge({ role }: { role: Role }) {
  const t = useT()
  return (
    <StatusBadge tone={ROLE_TONE[role]} dot={false}>
      {t(`enums.role.${role}`)}
    </StatusBadge>
  )
}

export function UserStatusBadge({ status }: { status: UserStatus }) {
  const t = useT()
  return <StatusBadge tone={STATUS_TONE[status]}>{t(`users.status.${status}`)}</StatusBadge>
}
