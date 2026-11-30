/**
 * Bildirishnoma turlari — panel bilan bir xil (crm-sotuv-paneli/src/modules/notifications/types.ts).
 * Panel ham, Telegram ham shu turlardan foydalanadi; matn panelda lug'atdan yasaladi.
 */
export const NOTIFICATION_KINDS = [
  "service_expiring",
  "service_expired",
  "crm_down",
  "server_offline",
  "server_warning",
  "ssl_expiring",
  "ssl_expired",
  "domain_expiring",
  "domain_expired",
  "dns_error",
  "setup_pending",
  "lead_overdue",
  "lead_due_today",
] as const
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number]
