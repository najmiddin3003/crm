"use client"

import { useT } from "@/i18n/client"
import { StatusBadge, type StatusTone } from "@/shared/components/status-badge"

import type { LeadStage } from "../types"

export const LEAD_STAGE_TONE: Record<LeadStage, StatusTone> = {
  new: "info",
  contacted: "primary",
  demo: "primary",
  negotiation: "warning",
  won: "success",
  lost: "neutral",
}

export function LeadStageBadge({ stage }: { stage: LeadStage }) {
  const t = useT()
  return <StatusBadge tone={LEAD_STAGE_TONE[stage]}>{t(`enums.leadStage.${stage}`)}</StatusBadge>
}
