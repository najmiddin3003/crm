/**
 * Kirish nuqtasi: env → logger → MongoDB → HTTP server.
 * To'xtatish (Ctrl+C / SIGTERM): yangi so'rovlar qabul qilinmaydi, ochiqlari tugaydi,
 * keyin baza ulanishi yopiladi.
 */
import { createApp } from "./app.ts"
import { deploymentWarnings, isCookieSecure, loadEnv, type Env } from "./config/env.ts"
import { connectMongo, disconnectMongo } from "./db/mongo.ts"
import { createJobs } from "./jobs/index.ts"
import { startScheduler, type Scheduler } from "./jobs/scheduler.ts"
import { createLogger } from "./lib/logger.ts"
import { createProbes } from "./modules/monitoring/probes.ts"
import { createTelegramClient } from "./modules/settings/telegram-client.ts"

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
  for (const warning of deploymentWarnings(env)) logger.warn(warning)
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

  const telegram = createTelegramClient()
  const app = createApp({
    logger,
    telegram,
    trustProxy: env.TRUST_PROXY,
    cookieSecure: isCookieSecure(env),
    encryptionKey: env.SETTINGS_ENCRYPTION_KEY,
    panelUrl: env.PANEL_URL,
  })
  const server = app.listen(env.PORT, env.HOST, (error) => {
    if (error) {
      logger.fatal({ err: error }, `Port ${env.PORT} band yoki ochib bo'lmadi`)
      process.exit(1)
    }
    logger.info(`Backend tayyor: http://${env.HOST}:${env.PORT}/api`)
  })

  let scheduler: Scheduler | null = null
  if (env.JOBS_ENABLED) {
    const jobs = createJobs({
      probes: createProbes(),
      telegram,
      encryptionKey: env.SETTINGS_ENCRYPTION_KEY,
      panelUrl: env.PANEL_URL,
    })
    scheduler = startScheduler(jobs, { logger })
  } else {
    logger.info("Fon ishlari o'chiq (JOBS_ENABLED=true bilan yoqiladi)")
  }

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
      Promise.resolve(scheduler?.stop())
        .then(() => disconnectMongo())
        .catch((error: unknown) => logger.error({ err: error }, "Baza ulanishini yopishda xato"))
        .finally(() => process.exit(0))
    })
  }
  process.once("SIGINT", shutdown)
  process.once("SIGTERM", shutdown)
}

void main()
