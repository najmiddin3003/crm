/**
 * Express ilovasi. Barcha yo'llar `/api` ostida (panel `NEXT_PUBLIC_API_URL=/api` bilan ishlaydi).
 * Har bir so'rovda sessiya aniqlanadi (`req.auth`), modullar ruxsatni o'zi tekshiradi.
 */
import { randomUUID } from "node:crypto"

import express, { type Express } from "express"
import helmet from "helmet"
import type { Logger } from "pino"
import { pinoHttp } from "pino-http"

import { pingMongo } from "./db/mongo.ts"
import { csrfGuard } from "./http/csrf.ts"
import { errorHandler, notFoundHandler } from "./http/error-handler.ts"
import { authRouter } from "./modules/auth/auth.routes.ts"
import type { LoginLimiter } from "./modules/auth/login-limiter.ts"
import { sessionMiddleware } from "./modules/auth/middleware.ts"
import { centersRouter } from "./modules/centers/center.routes.ts"
import { financeRouter } from "./modules/finance/finance.routes.ts"
import { infrastructureRouter } from "./modules/infrastructure/infrastructure.routes.ts"
import { agentRouter } from "./modules/monitoring/agent.routes.ts"
import { notificationsRouter } from "./modules/notifications/notifications.routes.ts"
import { salesRouter } from "./modules/sales/sales.routes.ts"
import { settingsRouter } from "./modules/settings/settings.routes.ts"
import { createTelegramClient, type TelegramClient } from "./modules/settings/telegram-client.ts"
import { usersRouter } from "./modules/users/users.routes.ts"
import { healthRouter } from "./routes/health.ts"

/** Logga faqat yo'l yoziladi: query'da qidiruv matni (ism, telefon) bo'lishi mumkin. */
const pathOnly = (url: string | undefined) => (url ?? "").split("?")[0]
const fullPath = (req: { url?: string; originalUrl?: string }) => pathOnly(req.originalUrl ?? req.url)

export interface AppOptions {
  logger: Logger
  /** Nechta proxy orqasida (nginx — 1). 0 — proxy'ga ishonilmaydi. */
  trustProxy?: number
  /** Baza holatini tekshirish (testlarda almashtiriladi). */
  checkDb?: () => Promise<boolean>
  /** Sessiya cookie'si faqat HTTPS orqali (production). */
  cookieSecure?: boolean
  /** Login urinishlari cheklovi (testlarda boshqa chegaralar bilan). */
  loginLimiter?: LoginLimiter
  /** Telegram Bot API (testlarda soxta mijoz — haqiqiy Telegram'ga so'rov ketmaydi). */
  telegram?: TelegramClient
  /** Bot tokenini shifrlash kaliti (`SETTINGS_ENCRYPTION_KEY`). */
  encryptionKey?: Buffer
  /** Panel manzili (`PANEL_URL`): `Sec-Fetch-Site` yubormaydigan eski brauzerlar uchun `Origin` tekshiruvi. */
  panelUrl?: string
}

export function createApp({
  logger,
  trustProxy = 0,
  checkDb = pingMongo,
  cookieSecure = false,
  loginLimiter,
  telegram = createTelegramClient(),
  encryptionKey,
  panelUrl,
}: AppOptions): Express {
  const app = express()
  app.set("trust proxy", trustProxy)
  // Query faqat oddiy satrlar: `?a[$gt]=` kabi ichma-ich obyektlar bazaga yetib bormaydi.
  app.set("query parser", "simple")
  app.set("etag", false)

  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => {
        const id = randomUUID()
        res.setHeader("X-Request-Id", id)
        return id
      },
      customLogLevel: (_req, res, error) =>
        error || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info",
      // originalUrl: router ichida `req.url` qisqaradi (`/api/auth/login` → `/login`).
      customSuccessMessage: (req, res) => `${req.method} ${fullPath(req)} ${res.statusCode}`,
      customErrorMessage: (req, res) => `${req.method} ${fullPath(req)} ${res.statusCode}`,
      // Ixcham log: sarlavhalar (cookie, user-agent) yozilmaydi.
      serializers: {
        req: (req: { id: unknown; method: string; url: string; remoteAddress?: string }) => ({
          id: req.id,
          method: req.method,
          url: pathOnly(req.url),
          ip: req.remoteAddress,
        }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
      autoLogging: { ignore: (req) => req.url === "/api/health" },
    })
  )
  app.use(helmet())
  app.use(express.json({ limit: "100kb" }))

  const api = express.Router()
  // Javoblarda shaxsiy ma'lumot bor — brauzer va proxy keshlamasin.
  api.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store")
    next()
  })
  api.use(csrfGuard({ panelUrl }))
  api.use("/health", healthRouter({ checkDb }))
  api.use(sessionMiddleware({ cookieSecure }))
  api.use("/auth", authRouter({ cookieSecure, limiter: loginLimiter }))
  api.use("/centers", centersRouter())
  api.use("/leads", salesRouter())
  api.use(infrastructureRouter())
  api.use(financeRouter())
  api.use(usersRouter())
  api.use("/agent", agentRouter())
  api.use("/notifications", notificationsRouter())
  api.use("/settings", settingsRouter({ telegram, encryptionKey }))

  app.use("/api", api)
  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
