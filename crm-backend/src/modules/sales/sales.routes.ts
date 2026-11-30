/**
 * Sotuv (docs/API.md → "Sotuv"). Yo'llar so'rovni tekshiradi va ruxsat talab qiladi;
 * ko'rinish doirasi va "faqat o'z lidi" qoidasi — `sales.service.ts` da.
 */
import { Router } from "express"

import type { Permission } from "../../config/rbac.ts"
import { parseIdParam } from "../../http/ids.ts"
import { parseOrThrow } from "../../http/validate.ts"
import { getAuth, requirePermission } from "../auth/middleware.ts"
import {
  addActivitySchema,
  convertLeadSchema,
  createLeadSchema,
  leadListQuerySchema,
  moveStageSchema,
  updateLeadSchema,
} from "./sales.schemas.ts"
import {
  addActivity,
  convertLead,
  createLead,
  getLead,
  getManagerStats,
  getSalesStats,
  listActivities,
  listLeads,
  moveStage,
  updateLead,
} from "./sales.service.ts"

const VIEW: [Permission, ...Permission[]] = ["leads:view:all", "leads:view:own"]

export function salesRouter(): Router {
  const router = Router()
  const view = requirePermission(...VIEW)
  const manage = requirePermission("leads:manage:own")

  router.get("/", view, async (req, res) => {
    res.json(await listLeads(getAuth(req), parseOrThrow(leadListQuerySchema, req.query)))
  })

  router.get("/stats", view, async (req, res) => {
    res.json(await getSalesStats(getAuth(req)))
  })

  router.get("/manager-stats", requirePermission("leads:view:all"), async (_req, res) => {
    res.json(await getManagerStats())
  })

  router.get("/:id", view, async (req, res) => {
    res.json(await getLead(getAuth(req), parseIdParam(req.params.id)))
  })

  router.post("/", manage, async (req, res) => {
    res.status(201).json(await createLead(getAuth(req), parseOrThrow(createLeadSchema, req.body)))
  })

  router.patch("/:id", manage, async (req, res) => {
    const id = parseIdParam(req.params.id)
    res.json(await updateLead(getAuth(req), id, parseOrThrow(updateLeadSchema, req.body)))
  })

  router.post("/:id/stage", manage, async (req, res) => {
    const id = parseIdParam(req.params.id)
    const { stage, lostReason } = parseOrThrow(moveStageSchema, req.body)
    res.json(await moveStage(getAuth(req), id, stage, lostReason))
  })

  router.post("/:id/convert", manage, async (req, res) => {
    const id = parseIdParam(req.params.id)
    res.json(await convertLead(getAuth(req), id, parseOrThrow(convertLeadSchema, req.body)))
  })

  router.get("/:id/activities", view, async (req, res) => {
    res.json(await listActivities(getAuth(req), parseIdParam(req.params.id)))
  })

  router.post("/:id/activities", manage, async (req, res) => {
    const id = parseIdParam(req.params.id)
    res.status(201).json(await addActivity(getAuth(req), id, parseOrThrow(addActivitySchema, req.body)))
  })

  return router
}
