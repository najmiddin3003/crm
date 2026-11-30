/**
 * Markazlar (docs/API.md → "Markazlar"). Yo'llar faqat so'rovni tekshiradi va ruxsat talab qiladi;
 * ko'rinish doirasi va biznes qoidalar — `center.service.ts` da.
 */
import { Router } from "express"

import type { Permission } from "../../config/rbac.ts"
import { parseIdParam } from "../../http/ids.ts"
import { parseOrThrow } from "../../http/validate.ts"
import { getAuth, requirePermission } from "../auth/middleware.ts"
import {
  centerListQuerySchema,
  createCenterSchema,
  servicePeriodSchema,
  setStatusSchema,
  updateCenterSchema,
  updateTechnicalSchema,
} from "./center.schemas.ts"
import {
  createCenter,
  getCenter,
  getCenterActivity,
  getCenterFilterOptions,
  getCenterStats,
  listCenters,
  setCenterStatus,
  updateCenter,
  updateCenterService,
  updateCenterTechnical,
} from "./center.service.ts"

const VIEW: [Permission, ...Permission[]] = ["centers:view:all", "centers:view:own"]

export function centersRouter(): Router {
  const router = Router()

  router.get("/", requirePermission(...VIEW), async (req, res) => {
    res.json(await listCenters(getAuth(req), parseOrThrow(centerListQuerySchema, req.query)))
  })

  router.get("/stats", requirePermission(...VIEW), async (req, res) => {
    res.json(await getCenterStats(getAuth(req)))
  })

  router.get("/filter-options", requirePermission(...VIEW), async (req, res) => {
    res.json(await getCenterFilterOptions(getAuth(req)))
  })

  router.get("/:id", requirePermission(...VIEW), async (req, res) => {
    res.json(await getCenter(getAuth(req), parseIdParam(req.params.id)))
  })

  router.get("/:id/activity", requirePermission(...VIEW), async (req, res) => {
    res.json(await getCenterActivity(getAuth(req), parseIdParam(req.params.id)))
  })

  router.post("/", requirePermission("centers:create"), async (req, res) => {
    res.status(201).json(await createCenter(getAuth(req), parseOrThrow(createCenterSchema, req.body)))
  })

  router.patch("/:id", requirePermission("centers:edit:own"), async (req, res) => {
    const id = parseIdParam(req.params.id)
    res.json(await updateCenter(getAuth(req), id, parseOrThrow(updateCenterSchema, req.body)))
  })

  router.put("/:id/service", requirePermission("centers:service:manage", "centers:edit:own"), async (req, res) => {
    const id = parseIdParam(req.params.id)
    res.json(await updateCenterService(getAuth(req), id, parseOrThrow(servicePeriodSchema, req.body)))
  })

  router.patch("/:id/technical", requirePermission("centers:technical:manage"), async (req, res) => {
    const id = parseIdParam(req.params.id)
    res.json(await updateCenterTechnical(getAuth(req), id, parseOrThrow(updateTechnicalSchema, req.body)))
  })

  router.post("/:id/status", requirePermission("centers:toggle-status"), async (req, res) => {
    const id = parseIdParam(req.params.id)
    const { status, reason } = parseOrThrow(setStatusSchema, req.body)
    res.json(await setCenterStatus(getAuth(req), id, status, reason))
  })

  return router
}
