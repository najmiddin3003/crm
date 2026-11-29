/**
 * Ma’lumotlardagi kodlarning (status, bosqich, kategoriya) o‘zbekcha nomlari.
 * Backend kodlarni (masalan, "online", "won") yuboradi — matn faqat frontendda.
 */
export const enums = {
  role: {
    director: "Bosh direktor",
    it: "IT xodimi",
    sales: "Sotuv menejeri",
  },
  centerStatus: {
    active: "Aktiv",
    inactive: "Noaktiv",
  },
  serviceState: {
    active: "Amalda",
    expiring: "Muddati tugayapti",
    expired: "Muddati tugagan",
  },
  crmStatus: {
    online: "Ishlayapti",
    degraded: "Sekin ishlayapti",
    offline: "Ishlamayapti",
    maintenance: "Texnik xizmatda",
    pending: "Sozlanmoqda",
  },
  domainHealth: {
    ok: "Faol",
    expiring: "Muddati tugayapti",
    expired: "Muddati tugagan",
    dns_error: "DNS xatosi",
  },
  sslStatus: {
    valid: "Amalda",
    expiring: "Muddati tugayapti",
    expired: "Muddati tugagan",
  },
  dnsStatus: {
    ok: "To‘g‘ri",
    error: "Xato",
    pending: "Kutilmoqda",
  },
  serverStatus: {
    online: "Ishlayapti",
    warning: "Yuklama yuqori",
    offline: "Ishlamayapti",
    maintenance: "Texnik xizmatda",
  },
  taskStatus: {
    todo: "Bajarilishi kerak",
    in_progress: "Jarayonda",
    done: "Bajarildi",
  },
  taskType: {
    setup: "Sozlash",
    renewal: "Uzaytirish",
    incident: "Nosozlik",
  },
  leadStage: {
    new: "Yangi",
    contacted: "Aloqa qilindi",
    demo: "Demo",
    negotiation: "Muzokara",
    won: "Sotildi",
    lost: "Rad etildi",
  },
  leadSource: {
    telegram: "Telegram",
    instagram: "Instagram",
    website: "Veb-sayt",
    referral: "Tavsiya",
    call: "Qo‘ng‘iroq",
    event: "Tadbir",
  },
  leadActivityType: {
    call: "Qo‘ng‘iroq",
    meeting: "Uchrashuv",
    demo: "Demo",
    note: "Izoh",
    stage_change: "Bosqich o‘zgardi",
  },
  transactionType: {
    income: "Kirim",
    expense: "Chiqim",
  },
  transactionCategory: {
    subscription: "Xizmat haqi",
    setup: "Ulash xizmati",
    other_income: "Boshqa kirim",
    servers: "Serverlar",
    domains: "Domenlar",
    salary: "Ish haqi",
    marketing: "Marketing",
    office: "Ofis xarajatlari",
    other_expense: "Boshqa chiqim",
  },
  paymentMethod: {
    cash: "Naqd",
    card: "Karta",
    transfer: "Bank o‘tkazmasi",
  },
} as const
