/**
 * Moliya (docs/API.md → "Moliya"): `/finance/summary`, `/finance/monthly`, `/finance/breakdown`,
 * `/transactions`. O'qish — `finance:view`, kiritish — `finance:manage` (faqat direktor).
 * `DELETE` yo'q — yozuv faqat sabab bilan bekor qilinadi.
 */
import { Router } from "express"

import { parseIdParam } from "../../http/ids.ts"
import { parseOrThrow } from "../../http/validate.ts"
import { getAuth, requirePermission } from "../auth/middleware.ts"
import {
  breakdownQuerySchema,
  cancelTransactionSchema,
  monthlyQuerySchema,
  transactionInputSchema,
  transactionListQuerySchema,
} from "./finance.schemas.ts"
import {
  cancelTransaction,
  createTransaction,
  getBreakdown,
  getMonthly,
  getSummary,
  getTotals,
  getTransaction,
  listTransactions,
  updateTransaction,
} from "./finance.service.ts"

export function financeRouter(): Router {
  const router = Router()
  const view = requirePermission("finance:view")
  const manage = requirePermission("finance:manage")

  router.get("/finance/summary", view, async (_req, res) => {
    res.json(await getSummary())
  })

  router.get("/finance/monthly", view, async (req, res) => {
    res.json(await getMonthly(parseOrThrow(monthlyQuerySchema, req.query).months))
  })

  router.get("/finance/breakdown", view, async (req, res) => {
    res.json(await getBreakdown(parseOrThrow(breakdownQuerySchema, req.query)))
  })

  router.get("/transactions", view, async (req, res) => {
    res.json(await listTransactions(parseOrThrow(transactionListQuerySchema, req.query)))
  })

  router.get("/transactions/totals", view, async (req, res) => {
    res.json(await getTotals(parseOrThrow(transactionListQuerySchema, req.query)))
  })

  router.get("/transactions/:id", view, async (req, res) => {
    res.json(await getTransaction(parseIdParam(req.params.id)))
  })

  router.post("/transactions", manage, async (req, res) => {
    res.status(201).json(await createTransaction(getAuth(req), parseOrThrow(transactionInputSchema, req.body)))
  })

  router.put("/transactions/:id", manage, async (req, res) => {
    const id = parseIdParam(req.params.id)
    res.json(await updateTransaction(id, parseOrThrow(transactionInputSchema, req.body)))
  })

  router.post("/transactions/:id/cancel", manage, async (req, res) => {
    const id = parseIdParam(req.params.id)
    const { reason } = parseOrThrow(cancelTransactionSchema, req.body)
    res.json(await cancelTransaction(getAuth(req), id, reason))
  })

  return router
}
