/**
 * Demo ma’lumotlar uchun boshlang‘ich qiymatlar.
 *
 * Xavfsizlik qoidalari:
 * - IP manzillar faqat RFC 5737 hujjat oraliqlaridan (192.0.2.x, 198.51.100.x, 203.0.113.x)
 * - domen va email'lar rezerv `.test` zonasida
 * - telefonlar "+998 00 ..." — mavjud bo‘lmagan operator kodi
 * Shunday qilib demo ma’lumot tasodifan haqiqiy server, sayt yoki odamga to‘g‘ri kelmaydi.
 */
import type { Role } from "@/config/rbac"
import type { ServerStatus } from "@/modules/infrastructure/types"

export const SEED_NUMBER = 20261129

export interface DemoUserSeed {
  _id: string
  fullName: string
  email: string
  phone: string
  role: Role
  isActive: boolean
}

/** Doimiy ID'lar — 3-bosqichdagi demo login shu foydalanuvchilar bilan ishlaydi. */
export const DEMO_USERS: DemoUserSeed[] = [
  { _id: "65a000000000000000000001", fullName: "Sardor Aliyev", email: "direktor@demo.test", phone: "+998 00 100 00 01", role: "director", isActive: true },
  { _id: "65a000000000000000000002", fullName: "Javohir Toshmatov", email: "it@demo.test", phone: "+998 00 100 00 02", role: "it", isActive: true },
  { _id: "65a000000000000000000003", fullName: "Madina Yusupova", email: "sotuv1@demo.test", phone: "+998 00 100 00 03", role: "sales", isActive: true },
  { _id: "65a000000000000000000004", fullName: "Bekzod Ergashev", email: "sotuv2@demo.test", phone: "+998 00 100 00 04", role: "sales", isActive: true },
  { _id: "65a000000000000000000005", fullName: "Nilufar Qodirova", email: "sotuv3@demo.test", phone: "+998 00 100 00 05", role: "sales", isActive: true },
  { _id: "65a000000000000000000006", fullName: "Otabek Rahimov", email: "it2@demo.test", phone: "+998 00 100 00 06", role: "it", isActive: false },
]

export interface ServerSeed {
  name: string
  provider: string
  location: string
  ipAddress: string
  os: string
  specs: { cpuCores: number; ramGb: number; diskGb: number }
  status: ServerStatus
  usage: { cpu: number; ram: number; disk: number }
  notes: string | null
  /** Oylik ijara narxi (so‘m) — moliya demo yozuvlari uchun. */
  monthlyCost: number
}

export const SERVER_SEEDS: ServerSeed[] = [
  { name: "vps-hel-01", provider: "Hetzner", location: "Helsinki", ipAddress: "203.0.113.10", os: "Ubuntu 24.04 LTS", specs: { cpuCores: 4, ramGb: 8, diskGb: 160 }, status: "online", usage: { cpu: 34, ram: 52, disk: 41 }, notes: null, monthlyCost: 450_000 },
  { name: "vps-hel-02", provider: "Hetzner", location: "Helsinki", ipAddress: "203.0.113.11", os: "Ubuntu 24.04 LTS", specs: { cpuCores: 8, ramGb: 16, diskGb: 240 }, status: "online", usage: { cpu: 47, ram: 61, disk: 55 }, notes: "Asosiy server — eng ko‘p markaz shu yerda", monthlyCost: 850_000 },
  { name: "vps-fra-01", provider: "DigitalOcean", location: "Frankfurt", ipAddress: "198.51.100.21", os: "Ubuntu 22.04 LTS", specs: { cpuCores: 4, ramGb: 8, diskGb: 160 }, status: "warning", usage: { cpu: 87, ram: 91, disk: 63 }, notes: "RAM yetishmayapti — kengaytirish rejalashtirilgan", monthlyCost: 600_000 },
  { name: "vps-ams-01", provider: "DigitalOcean", location: "Amsterdam", ipAddress: "198.51.100.22", os: "Debian 12", specs: { cpuCores: 2, ramGb: 4, diskGb: 80 }, status: "online", usage: { cpu: 22, ram: 40, disk: 38 }, notes: null, monthlyCost: 300_000 },
  { name: "vps-nue-01", provider: "Contabo", location: "Nürnberg", ipAddress: "192.0.2.31", os: "Ubuntu 24.04 LTS", specs: { cpuCores: 6, ramGb: 16, diskGb: 400 }, status: "online", usage: { cpu: 29, ram: 45, disk: 71 }, notes: null, monthlyCost: 400_000 },
  { name: "vps-tsh-01", provider: "Mahalliy DC", location: "Toshkent", ipAddress: "192.0.2.41", os: "Ubuntu 22.04 LTS", specs: { cpuCores: 4, ramGb: 8, diskGb: 200 }, status: "offline", usage: { cpu: 0, ram: 0, disk: 58 }, notes: "Ma’lumotlar markazida elektr uzilishi", monthlyCost: 550_000 },
  { name: "vps-tsh-02", provider: "Mahalliy DC", location: "Toshkent", ipAddress: "192.0.2.42", os: "Debian 12", specs: { cpuCores: 4, ramGb: 8, diskGb: 200 }, status: "maintenance", usage: { cpu: 6, ram: 21, disk: 33 }, notes: "Operatsion tizim yangilanmoqda", monthlyCost: 550_000 },
]

export type CenterPlan = "normal" | "expiring" | "expired" | "inactive" | "pending"

export interface CenterSeed {
  name: string
  slug: string
  city: string
  /** SERVER_SEEDS dagi indeks; null — hali sozlanmagan. */
  server: number | null
  plan: CenterPlan
  website: boolean
}

/** Ulangan sanasi bo‘yicha eskidan yangiga. */
export const CENTER_SEEDS: CenterSeed[] = [
  { name: "Bilim Plus", slug: "bilimplus", city: "Toshkent", server: 0, plan: "normal", website: true },
  { name: "Zukko Akademiya", slug: "zukko", city: "Toshkent", server: 0, plan: "normal", website: true },
  { name: "Ilm Nuri", slug: "ilmnuri", city: "Samarqand", server: 1, plan: "normal", website: false },
  { name: "Kelajak Avlodi", slug: "kelajakavlodi", city: "Andijon", server: 2, plan: "expiring", website: true },
  { name: "Iqtidor", slug: "iqtidor", city: "Buxoro", server: 1, plan: "normal", website: true },
  { name: "Mezon Ta’lim", slug: "mezontalim", city: "Namangan", server: 4, plan: "inactive", website: false },
  { name: "Sarbon", slug: "sarbon", city: "Farg‘ona", server: 2, plan: "normal", website: true },
  { name: "Istiqbol", slug: "istiqbol", city: "Qarshi", server: 5, plan: "normal", website: false },
  { name: "Tafakkur Markazi", slug: "tafakkur", city: "Toshkent", server: 1, plan: "expiring", website: true },
  { name: "Lingua Plus", slug: "linguaplus", city: "Toshkent", server: 3, plan: "normal", website: true },
  { name: "Matematika Olami", slug: "matematikaolami", city: "Jizzax", server: 4, plan: "normal", website: false },
  { name: "Barkamol Avlod", slug: "barkamol", city: "Nukus", server: 4, plan: "expired", website: false },
  { name: "Ziyo Nur", slug: "ziyonur", city: "Urganch", server: 2, plan: "normal", website: true },
  { name: "Oltin Qalam", slug: "oltinqalam", city: "Termiz", server: 6, plan: "normal", website: false },
  { name: "Kod Akademiyasi", slug: "kodakademiyasi", city: "Toshkent", server: 3, plan: "normal", website: true },
  { name: "Durdona", slug: "durdona", city: "Navoiy", server: 5, plan: "normal", website: false },
  { name: "Yangi Avlod", slug: "yangiavlod", city: "Samarqand", server: 0, plan: "normal", website: true },
  { name: "Ma’rifat", slug: "marifat", city: "Andijon", server: 1, plan: "inactive", website: false },
  { name: "Intellekt", slug: "intellekt", city: "Namangan", server: 2, plan: "expiring", website: true },
  { name: "Bilimdon", slug: "bilimdon", city: "Farg‘ona", server: 3, plan: "normal", website: true },
  { name: "Nurafshon", slug: "nurafshon", city: "Toshkent", server: 0, plan: "normal", website: false },
  { name: "Fan va Texnika", slug: "fanvatexnika", city: "Buxoro", server: 4, plan: "normal", website: true },
  { name: "English Time", slug: "englishtime", city: "Toshkent", server: 1, plan: "normal", website: true },
  { name: "Smart Kids", slug: "smartkids", city: "Samarqand", server: null, plan: "pending", website: false },
  { name: "Omad Ta’lim", slug: "omadtalim", city: "Qarshi", server: null, plan: "pending", website: true },
]

/** Shu indeksdan boshlab markazlar lid orqali kelgan ("sotildi" lidlar bilan bog‘lanadi). */
export const LEAD_LINKED_FROM_INDEX = 12

export const PERSON_NAMES = [
  "Aziz Karimov", "Dilnoza Rahimova", "Jasur Nazarov", "Gulnora Saidova", "Sherzod Mirzayev",
  "Kamola Hasanova", "Rustam Xolmatov", "Shahlo Abdullayeva", "Ulug‘bek Sobirov", "Feruza Islomova",
  "Doniyor Qosimov", "Malika Tursunova", "Bobur Rasulov", "Zarina Umarova", "Akmal Yo‘ldoshev",
  "Nodira Ahmedova", "Sanjar Valiyev", "Mohira Jo‘rayeva", "Farhod Normatov", "Laylo Mahmudova",
  "Islom Haydarov", "Sevara Ismoilova", "Temur Usmonov", "Dildora Ortiqova", "Alisher Komilov",
  "Munisa Rajabova", "Elyor Shukurov", "Hilola Mamatova", "Shoxrux Boboyev", "Yulduz Karimova",
]

export const CITIES = [
  "Toshkent", "Samarqand", "Buxoro", "Andijon", "Namangan", "Farg‘ona",
  "Qarshi", "Nukus", "Urganch", "Jizzax", "Termiz", "Navoiy",
]

/** Hali ulanmagan potensial markazlar (lidlar). */
export const PROSPECT_NAMES = [
  "Akademik Plus", "Bilim Darvozasi", "Yoshlar Akademiyasi", "Ilm Yo‘li", "Mantiq",
  "Ziyo Bulog‘i", "Aql Charxi", "Ustoz va Shogird", "Grand Ta’lim", "Prestij",
  "Maqsad", "Galaktika", "Orzu", "Kamalak", "Yuksalish", "Muvaffaqiyat",
  "Saodat", "Zamon", "Oydin", "Navbahor", "Marvarid", "Tong", "Unikal",
  "Nur Ta’lim", "Qanot", "Zenit",
]

export const CENTER_NOTES = [
  "Filial ochish rejasi bor",
  "Xizmat haqini har oy boshida to‘laydi",
  "Direktor bilan to‘g‘ridan-to‘g‘ri aloqa",
  "Qo‘shimcha modullarga qiziqish bildirgan",
]

export const NEXT_ACTIONS = [
  "Qayta qo‘ng‘iroq qilish",
  "Demo o‘tkazish",
  "Tijorat taklifini yuborish",
  "Shartnoma loyihasini kelishish",
  "Uchrashuv belgilash",
]

export const LOST_REASONS = [
  "Narx qimmat",
  "Boshqa CRM tizimini tanladi",
  "Hozircha kerak emas",
  "Javob bermayapti",
]

export const LEAD_ACTIVITY_TEXTS = {
  call: ["Birinchi qo‘ng‘iroq, qiziqish bildirdi", "Narxlar haqida so‘radi", "Qayta qo‘ng‘iroq qilishni so‘radi"],
  meeting: ["Ofisda uchrashuv bo‘ldi", "Direktor bilan uchrashildi"],
  demo: ["Onlayn demo o‘tkazildi", "Tizim imkoniyatlari ko‘rsatildi"],
  note: ["3 ta filiali bor", "Hozirgi tizimdan norozi", "Qaror yanvar oyida qabul qilinadi"],
} as const

export const CRM_VERSIONS = ["2.4.1", "2.4.1", "2.4.1", "2.4.0", "2.3.5"]

export const REGISTRARS = ["Ahost", "Webname", "Namecheap"]

export const DEACTIVATION_REASONS = [
  "Xizmat muddati tugadi, uzaytirilmadi",
  "To‘lov o‘z vaqtida qilinmadi",
]

/** G‘azna: noto‘g‘ri kiritilgan yozuvni bekor qilish sabablari (demo). */
export const FINANCE_CANCEL_REASONS = [
  "Ikki marta kiritilgan",
  "Summa noto‘g‘ri kiritilgan (ortiqcha nol)",
]
