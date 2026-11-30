/**
 * IT moduli (docs/API.md → "Infratuzilma"): `/infrastructure/overview`, `/servers`, `/domains`, `/it-tasks`.
 * O'qish — `infrastructure:view`, o'zgartirish — `infrastructure:manage` (faqat IT xodimi).
 */
import { Router } from "express"

import { parseIdParam } from "../../http/ids.ts"
import { parseOrThrow } from "../../http/validate.ts"
import { requirePermission } from "../auth/middleware.ts"
import {
  domainListQuerySchema,
  domainUpdateSchema,
  metricsQuerySchema,
  serverInputSchema,
  serverListQuerySchema,
  serverUpdateSchema,
  taskListQuerySchema,
  taskStatusSchema,
} from "./infrastructure.schemas.ts"
import {
  createServer,
  getOverview,
  getServer,
  getServerMetrics,
  listDomains,
  listServers,
  listTasks,
  setTaskStatus,
  updateDomain,
  updateServer,
} from "./infrastructure.service.ts"

export function infrastructureRouter(): Router {
  const router = Router()
  const view = requirePermission("infrastructure:view")
  const manage = requirePermission("infrastructure:manage")

  router.get("/infrastructure/overview", view, async (_req, res) => {
    res.json(await getOverview())
  })

  router.get("/servers", view, async (req, res) => {
    res.json(await listServers(parseOrThrow(serverListQuerySchema, req.query)))
  })

  router.post("/servers", manage, async (req, res) => {
    res.status(201).json(await createServer(parseOrThrow(serverInputSchema, req.body)))
  })

  router.get("/servers/:id", view, async (req, res) => {
    res.json(await getServer(parseIdParam(req.params.id)))
  })

  router.patch("/servers/:id", manage, async (req, res) => {
    const id = parseIdParam(req.params.id)
    res.json(await updateServer(id, parseOrThrow(serverUpdateSchema, req.body)))
  })

  router.get("/servers/:id/metrics", view, async (req, res) => {
    const id = parseIdParam(req.params.id)
    res.json(await getServerMetrics(id, parseOrThrow(metricsQuerySchema, req.query).range))
  })

  router.get("/domains", view, async (req, res) => {
    res.json(await listDomains(parseOrThrow(domainListQuerySchema, req.query)))
  })

  router.patch("/domains/:id", manage, async (req, res) => {
    const id = parseIdParam(req.params.id)
    res.json(await updateDomain(id, parseOrThrow(domainUpdateSchema, req.body)))
  })

  router.get("/it-tasks", view, async (req, res) => {
    res.json(await listTasks(parseOrThrow(taskListQuerySchema, req.query)))
  })

  router.post("/it-tasks/:id/status", manage, async (req, res) => {
    const id = parseIdParam(req.params.id)
    res.json(await setTaskStatus(id, parseOrThrow(taskStatusSchema, req.body).status))
  })

  return router
}
