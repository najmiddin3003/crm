/** Markazlar — panel tiplari bilan bir xil (crm-sotuv-paneli/src/modules/centers/types.ts). */

export const CENTER_STATUSES = ["active", "inactive"] as const
export type CenterStatus = (typeof CENTER_STATUSES)[number]

/** `pending` — markaz sotilgan, IT hali server/domenni sozlamagan. */
export const CRM_STATUSES = ["online", "degraded", "offline", "maintenance", "pending"] as const
export type CrmStatus = (typeof CRM_STATUSES)[number]

export const CENTER_ACTIVITY_KINDS = [
  "created",
  "status_changed",
  "service_extended",
  "info_updated",
  "technical_updated",
  "server_changed",
] as const
export type CenterActivityKind = (typeof CENTER_ACTIVITY_KINDS)[number]

/** `technical` yozuvlar faqat texnik ruxsat bilan ko'rinadi. */
export const CENTER_ACTIVITY_CATEGORIES = ["general", "technical"] as const
export type CenterActivityCategory = (typeof CENTER_ACTIVITY_CATEGORIES)[number]
