/**
 * Kirish nuqtasi: env → logger → MongoDB → HTTP server.
 * To'xtatish (Ctrl+C / SIGTERM): yangi so'rovlar qabul qilinmaydi, ochiqlari tugaydi,
 * keyin baza ulanishi yopiladi.
 */
import { createApp } from "./app.ts"
import { loadEnv, type Env } from "./config/env.ts"
import { connectMongo, disconnectMongo } from "./db/mongo.ts"
import { createLogger } from "./lib/logger.ts"

const SHUTDOWN_TIMEOUT_MS = 10_000

async function main() {
  let env: Env
  try {
    env = loadEnv()
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }

  const logger = createLogger(env)
  try {
    await connectMongo({
      uri: env.MONGODB_URI,
      dbName: env.MONGODB_DB,
      dnsServers: env.DNS_SERVERS,
      autoIndex: env.NODE_ENV !== "production",
      logger,
    })
  } catch (error) {
    logger.fatal({ err: error }, "MongoDB'ga ulanib bo'lmadi (lokal baza uchun: npm run db:local)")
    process.exit(1)
  }

  const app = createApp({
    logger,
    trustProxy: env.TRUST_PROXY,
    cookieSecure: env.COOKIE_SECURE ?? env.NODE_ENV === "production",
    encryptionKey: env.SETTINGS_ENCRYPTION_KEY,
  })
  const server = app.listen(env.PORT, env.HOST, (error) => {
    if (error) {
      logger.fatal({ err: error }, `Port ${env.PORT} band yoki ochib bo'lmadi`)
      process.exit(1)
    }
    logger.info(`Backend tayyor: http://${env.HOST}:${env.PORT}/api`)
  })

  let stopping = false
  const shutdown = (signal: NodeJS.Signals) => {
    if (stopping) return
    stopping = true
    logger.info({ signal }, "Server to'xtatilmoqda")
    setTimeout(() => {
      logger.error("To'xtatish juda uzoq davom etdi — majburan chiqilmoqda")
      process.exit(1)
    }, SHUTDOWN_TIMEOUT_MS).unref()
    server.close(() => {
      disconnectMongo()
        .catch((error: unknown) => logger.error({ err: error }, "Baza ulanishini yopishda xato"))
        .finally(() => process.exit(0))
    })
  }
  process.once("SIGINT", shutdown)
  process.once("SIGTERM", shutdown)
}

void main()
