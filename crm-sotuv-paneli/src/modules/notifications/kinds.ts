import type { NotificationKind } from "./types"

/**
 * Bildirishnoma turlari bo‘limlar bo‘yicha — Telegram chatlariga qaysi xabarlar ketishini
 * tanlashda ishlatiladi (masalan, IT guruhiga — infratuzilma, sotuv guruhiga — lidlar).
 */
export const NOTIFICATION_KIND_GROUPS = {
  centers: ["service_expiring", "service_expired", "crm_down", "setup_pending"],
  infrastructure: [
    "server_offline",
    "server_warning",
    "ssl_expiring",
    "ssl_expired",
    "domain_expiring",
    "domain_expired",
    "dns_error",
  ],
  sales: ["lead_overdue", "lead_due_today"],
} as const satisfies Record<string, readonly NotificationKind[]>

export type NotificationKindGroup = keyof typeof NOTIFICATION_KIND_GROUPS

export const NOTIFICATION_KIND_GROUP_KEYS = Object.keys(NOTIFICATION_KIND_GROUPS) as NotificationKindGroup[]

export const ALL_NOTIFICATION_KINDS: readonly NotificationKind[] = NOTIFICATION_KIND_GROUP_KEYS.flatMap(
  (group) => NOTIFICATION_KIND_GROUPS[group]
)

export function isNotificationKind(value: string): value is NotificationKind {
  return (ALL_NOTIFICATION_KINDS as readonly string[]).includes(value)
}
