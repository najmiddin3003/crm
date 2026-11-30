/**
 * Express ilovasi. Barcha yo'llar `/api` ostida (panel `NEXT_PUBLIC_API_URL=/api` bilan ishlaydi).
 * Modullar (auth, centers, ...) keyingi bosqichlarda `api` routeriga ulanadi.
 */
import { randomUUID } from "node:crypto"

import express, { type Express } from "express"
import helmet from "helmet"
import type { Logger } from "pino"
import { pinoHttp } from "pino-http"

import { pingMongo } from "./db/mongo.ts"
import { errorHandler, notFoundHandler } from "./http/error-handler.ts"
import { healthRouter } from "./routes/health.ts"

export interface AppOptions {
  logger: Logger
  /** Nechta proxy orqasida (nginx — 1). 0 — proxy'ga ishonilmaydi. */
  trustProxy?: number
  /** Baza holatini tekshirish (testlarda almashtiriladi). */
  checkDb?: () => Promise<boolean>
}

export function createApp({ logger, trustProxy = 0, checkDb = pingMongo }: AppOptions): Express {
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
      customSuccessMessage: (req, res) => `${req.method} ${req.url} ${res.statusCode}`,
      customErrorMessage: (req, res) => `${req.method} ${req.url} ${res.statusCode}`,
      // Ixcham log: sarlavhalar (cookie, user-agent) yozilmaydi.
      serializers: {
        req: (req: { id: unknown; method: string; url: string; remoteAddress?: string }) => ({
          id: req.id,
          method: req.method,
          url: req.url,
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
  api.use("/health", healthRouter({ checkDb }))

  app.use("/api", api)
  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
