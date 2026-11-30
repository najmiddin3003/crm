/**
 * Sozlamalar (docs/API.md → "Sozlamalar"): `/settings/telegram`, `/settings/system`.
 * Hammasi — `settings:manage` (IT xodimi). Bot tokeni faqat kiradi, hech qachon qaytmaydi.
 */
import { Router } from "express"

import { parseIdParam } from "../../http/ids.ts"
import { parseOrThrow } from "../../http/validate.ts"
import { requirePermission } from "../auth/middleware.ts"
import { connectTelegramSchema, telegramChatSchema, telegramChatUpdateSchema } from "./settings.schemas.ts"
import {
  addTelegramChat,
  connectTelegram,
  disconnectTelegram,
  getSystemInfo,
  getTelegram,
  removeTelegramChat,
  sendTelegramTest,
  updateTelegramChat,
  type SettingsDeps,
} from "./settings.service.ts"

export function settingsRouter(deps: SettingsDeps): Router {
  const router = Router()
  router.use(requirePermission("settings:manage"))

  router.get("/telegram", async (_req, res) => {
    res.json(await getTelegram())
  })

  router.post("/telegram/connect", async (req, res) => {
    const { token } = parseOrThrow(connectTelegramSchema, req.body)
    res.json(await connectTelegram(deps, token))
  })

  router.delete("/telegram", async (_req, res) => {
    res.json(await disconnectTelegram())
  })

  router.post("/telegram/chats", async (req, res) => {
    res.status(201).json(await addTelegramChat(parseOrThrow(telegramChatSchema, req.body)))
  })

  router.patch("/telegram/chats/:id", async (req, res) => {
    const id = parseIdParam(req.params.id)
    res.json(await updateTelegramChat(id, parseOrThrow(telegramChatUpdateSchema, req.body)))
  })

  router.delete("/telegram/chats/:id", async (req, res) => {
    res.json(await removeTelegramChat(parseIdParam(req.params.id)))
  })

  router.post("/telegram/test", async (_req, res) => {
    res.json(await sendTelegramTest(deps))
  })

  router.get("/system", (_req, res) => {
    res.json(getSystemInfo())
  })

  return router
}
