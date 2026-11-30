/**
 * Xizmat muddati holati — tugash sanasidan hisoblanadi, saqlanmaydi.
 * Panel bilan bir xil (crm-sotuv-paneli/src/modules/centers/lib/service-state.ts).
 */
export const SERVICE_STATES = ["active", "expiring", "expired"] as const
export type ServiceState = (typeof SERVICE_STATES)[number]

/** Shuncha kun yoki undan kam qolsa — "muddati tugayapti". */
export const SERVICE_EXPIRING_DAYS = 30

const DAY_MS = 24 * 60 * 60 * 1000

export function getServiceState(endDate: Date, now = new Date()): ServiceState {
  const diff = endDate.getTime() - now.getTime()
  if (diff < 0) return "expired"
  if (diff <= SERVICE_EXPIRING_DAYS * DAY_MS) return "expiring"
  return "active"
}

/** `getServiceState` ning baza so'rovi ko'rinishi (`service.endDate` uchun shart). */
export function serviceStateCondition(state: ServiceState, now = new Date()): Record<string, Date> {
  const limit = new Date(now.getTime() + SERVICE_EXPIRING_DAYS * DAY_MS)
  if (state === "expired") return { $lt: now }
  if (state === "expiring") return { $gte: now, $lte: limit }
  return { $gt: limit }
}
