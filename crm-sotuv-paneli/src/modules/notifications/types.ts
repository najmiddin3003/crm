import type { ISODateString } from "@/services/core/types"

export type NotificationSeverity = "critical" | "warning" | "info"

export type NotificationKind =
  | "service_expiring"
  | "service_expired"
  | "crm_down"
  | "server_offline"
  | "server_warning"
  | "ssl_expiring"
  | "ssl_expired"
  | "domain_expiring"
  | "domain_expired"
  | "dns_error"
  | "setup_pending"
  | "lead_overdue"
  | "lead_due_today"

/**
 * Bildirishnoma. Matn frontendda `notifications.kinds.<kind>` shablonidan yasaladi,
 * backend faqat tur va qiymatlarni (`params`) yuboradi. Telegram xabarlari ham shu turlardan.
 */
export interface AppNotification {
  /** Barqaror ID: tur + obyekt + sana. O‘qilgan holat shu bo‘yicha saqlanadi. */
  id: string
  kind: NotificationKind
  severity: NotificationSeverity
  params: Record<string, string>
  /** Bosilganda ochiladigan sahifa. */
  href: string
  createdAt: ISODateString
  read: boolean
}

export interface NotificationList {
  items: AppNotification[]
  unreadCount: number
}
