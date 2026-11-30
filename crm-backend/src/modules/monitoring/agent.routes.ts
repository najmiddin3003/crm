/** Server agenti (`/api/agent`): sessiya emas, server kaliti bilan (`Authorization: Bearer …`). */
import { Router } from "express"

import { AppError } from "../../http/errors.ts"
import { ingestMetrics, parseAgentKey } from "./agent.ts"

export function agentRouter(): Router {
  const router = Router()

  router.post("/metrics", async (req, res) => {
    const key = parseAgentKey(req.get("authorization"))
    if (!key) throw new AppError("unauthorized")
    await ingestMetrics(key, req.body)
    res.status(204).end()
  })

  return router
}
