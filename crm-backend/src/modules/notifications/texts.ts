/**
 * Bildirishnoma matnlari — Telegram uchun. Panel matnni o'z lug'atidan yasaydi
 * (crm-sotuv-paneli/src/i18n/locales/uz/notifications.ts → `kinds`) — shablonlar aynan bir xil.
 */
import type { NotificationKind } from "./constants.ts"

const TEMPLATES: Record<NotificationKind, string> = {
  service_expiring: "{center} — xizmat muddati {days} kundan keyin tugaydi",
  service_expired: "{center} — xizmat muddati tugagan",
  crm_down: "{center} — CRM ishlamayapti",
  server_offline: "{server} serveri ishlamayapti",
  server_warning: "{server} — yuklama yuqori (CPU {cpu}%, RAM {ram}%)",
  ssl_expiring: "{domain} — SSL sertifikat {days} kundan keyin tugaydi",
  ssl_expired: "{domain} — SSL sertifikat muddati tugagan",
  domain_expiring: "{domain} domeni {days} kundan keyin tugaydi",
  domain_expired: "{domain} domeni muddati tugagan",
  dns_error: "{domain} — DNS xatosi",
  setup_pending: "{center} — server va domenni sozlash kutilmoqda",
  lead_overdue: "{lead} — «{action}» muddati o‘tdi",
  lead_due_today: "{lead} — bugun: «{action}»",
}

export function notificationText(kind: NotificationKind, params: Record<string, string>): string {
  return TEMPLATES[kind].replace(/\{(\w+)\}/g, (match, key: string) => params[key] ?? match)
}
