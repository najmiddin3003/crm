import type { ServiceState } from "../types"

/** Xizmat muddati shuncha kun yoki undan kam qolsa — "muddati tugayapti". */
export const SERVICE_EXPIRING_DAYS = 30

const DAY_MS = 24 * 60 * 60 * 1000

export function getServiceState(endDate: string, now: Date = new Date()): ServiceState {
  const diff = new Date(endDate).getTime() - now.getTime()
  if (diff < 0) return "expired"
  if (diff <= SERVICE_EXPIRING_DAYS * DAY_MS) return "expiring"
  return "active"
}

/** Xizmat muddatining necha foizi o‘tgan (0–100). */
export function getServiceProgress(service: { startDate: string; endDate: string }, now: Date = new Date()): number {
  const start = Date.parse(service.startDate)
  const end = Date.parse(service.endDate)
  if (end <= start) return 100
  return Math.round(Math.min(100, Math.max(0, ((now.getTime() - start) / (end - start)) * 100)))
}
