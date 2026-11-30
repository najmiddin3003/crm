/**
 * MongoDB ulanishi (Mongoose).
 * Ulanish manzili (MONGODB_URI) hech qachon logga yozilmaydi — ichida parol bo'lishi mumkin.
 */
import dns from "node:dns"

import mongoose from "mongoose"
import type { Logger } from "pino"

const FALLBACK_DNS = ["8.8.8.8", "1.1.1.1"]

/** O'zimiz yopayotgan bo'lsak — "ulanish uzildi" ogohlantirishi chiqmaydi. */
let closing = false

const isLoopback = (server: string) =>
  server.startsWith("127.") || server === "::1" || server.startsWith("[::1]")

/**
 * `mongodb+srv://` manzili DNS SRV yozuvini talab qiladi. Ba'zi kompyuterlarda tizim DNS'i
 * faqat 127.0.0.1 (SRV so'rovini rad etadi → `querySrv ECONNREFUSED`). Shunday holatda —
 * ochiq DNS serverlari. `DNS_SERVERS` berilgan bo'lsa, doim o'shalar ishlatiladi.
 */
export function pickDnsServers(
  uri: string,
  current: readonly string[],
  override?: readonly string[]
): string[] | null {
  if (!uri.startsWith("mongodb+srv://")) return null
  if (override && override.length > 0) return [...override]
  if (current.length === 0 || current.every(isLoopback)) return [...FALLBACK_DNS]
  return null
}

export interface ConnectOptions {
  uri: string
  dbName: string
  logger: Logger
  dnsServers?: readonly string[]
  /** Sxemadagi indekslarni ulanishda avtomatik yaratish (production'da — o'chiq, `npm run db:indexes`). */
  autoIndex?: boolean
}

export async function connectMongo({
  uri,
  dbName,
  logger,
  dnsServers,
  autoIndex = true,
}: ConnectOptions): Promise<void> {
  const servers = pickDnsServers(uri, dns.getServers(), dnsServers)
  if (servers) {
    dns.setServers(servers)
    logger.info({ dnsServers: servers }, "mongodb+srv uchun DNS serverlari o'rnatildi")
  }

  mongoose.set("strictQuery", true)
  closing = false
  const { connection } = mongoose
  connection.on("disconnected", () => {
    if (!closing) logger.warn("MongoDB ulanishi uzildi")
  })
  connection.on("reconnected", () => logger.info("MongoDB'ga qayta ulandi"))

  await mongoose.connect(uri, { dbName, autoIndex, serverSelectionTimeoutMS: 10_000 })
  logger.info({ db: dbName }, "MongoDB'ga ulandi")
}

export async function disconnectMongo(): Promise<void> {
  closing = true
  await mongoose.disconnect()
}

/** Baza javob beryaptimi (health uchun). Uzilgan bo'lsa — darhol `false`, kutmaydi. */
export async function pingMongo(timeoutMs = 2_000): Promise<boolean> {
  const db = mongoose.connection.db
  if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected || !db) return false
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs)
  })
  try {
    return await Promise.race([db.admin().ping().then(() => true), timeout])
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}
