"use client"

import { useT } from "@/i18n/client"
import { StatusBadge, type StatusTone } from "@/shared/components/status-badge"

import type { CenterStatus, CrmStatus, DomainHealth, ServiceState, SslStatus } from "../types"

export const CENTER_STATUS_TONE: Record<CenterStatus, StatusTone> = { active: "success", inactive: "neutral" }
export const SERVICE_STATE_TONE: Record<ServiceState, StatusTone> = {
  active: "success",
  expiring: "warning",
  expired: "danger",
}
export const CRM_STATUS_TONE: Record<CrmStatus, StatusTone> = {
  online: "success",
  degraded: "warning",
  offline: "danger",
  maintenance: "info",
  pending: "primary",
}
export const DOMAIN_HEALTH_TONE: Record<DomainHealth, StatusTone> = {
  ok: "success",
  expiring: "warning",
  expired: "danger",
  dns_error: "danger",
}
export const SSL_STATUS_TONE: Record<SslStatus, StatusTone> = { valid: "success", expiring: "warning", expired: "danger" }

export function CenterStatusBadge({ status }: { status: CenterStatus }) {
  const t = useT()
  return <StatusBadge tone={CENTER_STATUS_TONE[status]}>{t(`enums.centerStatus.${status}`)}</StatusBadge>
}

export function ServiceStateBadge({ state }: { state: ServiceState }) {
  const t = useT()
  return <StatusBadge tone={SERVICE_STATE_TONE[state]}>{t(`enums.serviceState.${state}`)}</StatusBadge>
}

export function CrmStatusBadge({ status }: { status: CrmStatus }) {
  const t = useT()
  return (
    <StatusBadge tone={CRM_STATUS_TONE[status]} pulse={status === "offline"}>
      {t(`enums.crmStatus.${status}`)}
    </StatusBadge>
  )
}

export function DomainHealthBadge({ health }: { health: DomainHealth }) {
  const t = useT()
  return <StatusBadge tone={DOMAIN_HEALTH_TONE[health]}>{t(`enums.domainHealth.${health}`)}</StatusBadge>
}

export function SslStatusBadge({ status }: { status: SslStatus }) {
  const t = useT()
  return <StatusBadge tone={SSL_STATUS_TONE[status]}>{t(`enums.sslStatus.${status}`)}</StatusBadge>
}
