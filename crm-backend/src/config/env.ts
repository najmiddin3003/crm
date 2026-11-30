/**
 * Muhit o'zgaruvchilari — ishga tushishda bir marta tekshiriladi.
 * Noto'g'ri bo'lsa server ishga tushmaydi va qaysi o'zgaruvchi xatoligini aytadi
 * (qiymatning o'zi xabarga yozilmaydi: MONGODB_URI ichida parol bo'lishi mumkin).
 */
import { isIP } from "node:net"

import { z } from "zod"

const LOG_LEVELS = ["fatal", "error", "warn", "info", "debug", "trace", "silent"] as const

const dnsServers = z
  .string()
  .transform((value) => value.split(",").map((item) => item.trim()).filter(Boolean))
  .pipe(z.array(z.string().refine((ip) => isIP(ip) !== 0, "IP manzil bo'lishi kerak")).min(1))

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().min(1).default("127.0.0.1"),
  MONGODB_URI: z
    .string({ error: "majburiy (masalan, mongodb://127.0.0.1:27027/?replicaSet=rs0)" })
    .regex(/^mongodb(\+srv)?:\/\/\S+$/, "mongodb:// yoki mongodb+srv:// bilan boshlanishi kerak"),
  MONGODB_DB: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,63}$/, "faqat harf, raqam, _ va - (1–63 belgi)")
    .default("crm"),
  LOG_LEVEL: z.enum(LOG_LEVELS).default("info"),
  /** Express "trust proxy": nechta proxy orqasida turibdi (nginx bo'lsa — 1). */
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  /** Faqat mongodb+srv:// uchun: "8.8.8.8,1.1.1.1". */
  DNS_SERVERS: dnsServers.optional(),
  /** Sessiya cookie'si faqat HTTPS orqali yuborilsin. Berilmasa: production'da — ha, aks holda — yo'q. */
  COOKIE_SECURE: z
    .enum(["true", "false"], { error: "true yoki false" })
    .transform((value) => value === "true")
    .optional(),
  /**
   * Bazadagi maxfiy sozlamalarni (Telegram bot tokeni) shifrlash kaliti: 32 bayt, base64.
   * Yaratish: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.
   * Berilmasa — Telegram botni ulab bo'lmaydi (qolgan hammasi ishlaydi).
   */
  /**
   * Fon ishlari (CRM, DNS/SSL tekshiruvi, Telegram'ga xabar). Standart — o'chiq: lokal va demo bazada
   * `.test` domenlar tekshirilib, hammasi "ishlamayapti" bo'lib qolmasligi uchun.
   */
  JOBS_ENABLED: z
    .enum(["true", "false"], { error: "true yoki false" })
    .transform((value) => value === "true")
    .default(false),
  /** Panel manzili (masalan, https://panel.markaz.uz) — Telegram xabarlaridagi havolalar uchun. */
  PANEL_URL: z
    .url({ protocol: /^https?$/, error: "http(s):// bilan boshlanadigan manzil" })
    .transform((value) => value.replace(/\/+$/, ""))
    .optional(),
  SETTINGS_ENCRYPTION_KEY: z
    .string()
    .transform((value) => Buffer.from(value, "base64"))
    .refine((key) => key.length === 32, "32 baytlik base64 kalit bo'lishi kerak")
    .optional(),
})

export type Env = z.infer<typeof envSchema>

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  // `.env` da `KALIT=` bo'sh qoldirilsa — standart qiymat ishlasin.
  const filled = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== undefined && value.trim() !== "")
  )
  const result = envSchema.safeParse(filled)
  if (!result.success) {
    const lines = result.error.issues.map((issue) => `  - ${issue.path.join(".") || "(env)"}: ${issue.message}`)
    throw new Error(`Muhit o'zgaruvchilari noto'g'ri (.env faylini tekshiring):\n${lines.join("\n")}`)
  }
  return result.data
}

/** Sessiya cookie'si faqat HTTPS orqali: `COOKIE_SECURE`, berilmasa — production'da. */
export function isCookieSecure(env: Env): boolean {
  return env.COOKIE_SECURE ?? env.NODE_ENV === "production"
}

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "::1", "localhost"])

/**
 * Xavfsizlikka ta'sir qiladigan, lekin serverni to'xtatmaydigan sozlash xatolari — ishga tushishda
 * logga ogohlantirish bo'lib chiqadi (deploy paytida ko'zdan qochmasin).
 */
export function deploymentWarnings(env: Env): string[] {
  const warnings: string[] = []
  const exposed = env.TRUST_PROXY > 0 || !LOOPBACK_HOSTS.has(env.HOST)
  if (env.NODE_ENV === "production" && env.TRUST_PROXY === 0) {
    warnings.push(
      "TRUST_PROXY=0: nginx orqasida barcha so'rovlar bitta IP'dan ko'rinadi va login cheklovi hammani birga bloklaydi. " +
        "nginx bilan — TRUST_PROXY=1 (nginx X-Forwarded-For sarlavhasini qo'yishi kerak)"
    )
  }
  if ((env.NODE_ENV === "production" || exposed) && !isCookieSecure(env)) {
    warnings.push("Sessiya cookie'si Secure emas: HTTPS bilan ishlaganda NODE_ENV=production yoki COOKIE_SECURE=true bo'lsin")
  }
  if (env.NODE_ENV !== "production" && exposed) {
    warnings.push("NODE_ENV=production berilmagan: server tashqariga ochiq, lekin development rejimida ishlayapti")
  }
  if (env.NODE_ENV === "production" && !env.PANEL_URL) {
    warnings.push("PANEL_URL berilmagan: eski brauzerlar uchun Origin tekshiruvi (CSRF) va Telegram havolalari o'chiq")
  }
  return warnings
}
