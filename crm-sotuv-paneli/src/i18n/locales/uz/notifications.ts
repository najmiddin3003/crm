/**
 * Bildirishnomalar. Har bir tur uchun shablon — {nom} o‘rniga ma’lumot qo‘yiladi.
 * 9-bosqichda xuddi shu turlar Telegram'ga ham yuboriladi.
 */
export const notifications = {
  title: "Bildirishnomalar",
  open: "Bildirishnomalarni ochish",
  unreadCount: "{count} ta o‘qilmagan",
  markAllRead: "Hammasini o‘qildi deb belgilash",
  empty: "Yangi bildirishnoma yo‘q",
  emptyDescription: "Muddati tugayotgan xizmatlar, server nosozliklari va boshqa muhim hodisalar shu yerda chiqadi.",
  kinds: {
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
  },
} as const
