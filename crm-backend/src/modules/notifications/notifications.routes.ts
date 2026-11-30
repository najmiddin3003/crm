/**
 * Bildirishnomalar (docs/API.md → "Bildirishnomalar"). Har bir kirgan xodim uchun — ro'yxat
 * uning ruxsatlariga qarab hisoblanadi, alohida ruxsat talab qilinmaydi.
 */
import { Router } from "express"
import { z } from "zod"

import { parseOrThrow } from "../../http/validate.ts"
import { getAuth, requireAuth } from "../auth/middleware.ts"
import { listNotifications, markAllRead, markRead } from "./notifications.service.ts"

const markReadSchema = z.object({
  ids: z.array(z.string().min(1).max(120)).max(500),
})

export function notificationsRouter(): Router {
  const router = Router()
  router.use(requireAuth)

  router.get("/", async (req, res) => {
    res.json(await listNotifications(getAuth(req)))
  })

  router.post("/read", async (req, res) => {
    await markRead(getAuth(req), parseOrThrow(markReadSchema, req.body).ids)
    res.status(204).end()
  })

  router.post("/read-all", async (req, res) => {
    await markAllRead(getAuth(req))
    res.status(204).end()
  })

  return router
}
