/** IT moduli — panel tiplari bilan bir xil (crm-sotuv-paneli/src/modules/infrastructure/types.ts). */

export const SERVER_STATUSES = ["online", "warning", "offline", "maintenance"] as const
export type ServerStatus = (typeof SERVER_STATUSES)[number]

export const DNS_STATUSES = ["ok", "error", "pending"] as const
export type DnsStatus = (typeof DNS_STATUSES)[number]

export const TASK_STATUSES = ["todo", "in_progress", "done"] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

/** `setup` — lid "sotildi" bo'lganda avtomatik yaratiladi. */
export const TASK_TYPES = ["setup", "renewal", "incident"] as const
export type TaskType = (typeof TASK_TYPES)[number]
