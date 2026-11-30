import { Router } from "express"

/**
 * `GET /api/health` — server va baza holati (monitoring, deploy tekshiruvi uchun).
 * Ichki tafsilot (versiya, manzil) qaytarilmaydi.
 */
export function healthRouter({ checkDb }: { checkDb: () => Promise<boolean> }): Router {
  const router = Router()
  router.get("/", async (_req, res) => {
    const dbUp = await checkDb()
    res.status(dbUp ? 200 : 503).json({ status: dbUp ? "ok" : "error", db: dbUp ? "up" : "down" })
  })
  return router
}
