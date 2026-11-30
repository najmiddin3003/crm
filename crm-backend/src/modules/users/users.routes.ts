/**
 * Xodimlar (docs/API.md → "Xodimlar"): `/users`, `/staff-access`.
 * Boshqarish — `users:manage` (direktor yoki huquq topshirilgan IT xodimi),
 * huquqni topshirish / qaytarib olish — `users:delegate` (faqat direktor). `DELETE /users` yo'q.
 */
import { Router } from "express"

import { parseIdParam } from "../../http/ids.ts"
import { parseOrThrow } from "../../http/validate.ts"
import { getAuth, requirePermission } from "../auth/middleware.ts"
import {
  activityQuerySchema,
  blockUserSchema,
  createUserSchema,
  grantAccessSchema,
  updateUserSchema,
  userListQuerySchema,
} from "./users.schemas.ts"
import {
  blockUser,
  createUser,
  getAssignments,
  getStaffAccess,
  getUser,
  grantStaffAccess,
  listStaffActivity,
  listUsers,
  revokeStaffAccess,
  unblockUser,
  updateUser,
} from "./users.service.ts"

export function usersRouter(): Router {
  const router = Router()
  const manage = requirePermission("users:manage")
  const delegate = requirePermission("users:delegate")

  router.get("/users", manage, async (req, res) => {
    res.json(await listUsers(parseOrThrow(userListQuerySchema, req.query)))
  })

  router.get("/users/activity", manage, async (req, res) => {
    res.json(await listStaffActivity(parseOrThrow(activityQuerySchema, req.query).limit))
  })

  router.get("/users/:id", manage, async (req, res) => {
    res.json(await getUser(parseIdParam(req.params.id)))
  })

  router.get("/users/:id/assignments", manage, async (req, res) => {
    res.json(await getAssignments(parseIdParam(req.params.id)))
  })

  router.post("/users", manage, async (req, res) => {
    res.status(201).json(await createUser(getAuth(req), parseOrThrow(createUserSchema, req.body)))
  })

  router.patch("/users/:id", manage, async (req, res) => {
    const id = parseIdParam(req.params.id)
    res.json(await updateUser(getAuth(req), id, parseOrThrow(updateUserSchema, req.body)))
  })

  router.post("/users/:id/block", manage, async (req, res) => {
    const id = parseIdParam(req.params.id)
    const { reason } = parseOrThrow(blockUserSchema, req.body)
    res.json(await blockUser(getAuth(req), id, reason))
  })

  router.post("/users/:id/unblock", manage, async (req, res) => {
    res.json(await unblockUser(getAuth(req), parseIdParam(req.params.id)))
  })

  router.get("/staff-access", requirePermission("users:manage", "users:delegate"), async (_req, res) => {
    res.json(await getStaffAccess())
  })

  router.put("/staff-access", delegate, async (req, res) => {
    const { userId } = parseOrThrow(grantAccessSchema, req.body)
    res.json(await grantStaffAccess(getAuth(req), userId))
  })

  router.delete("/staff-access", delegate, async (req, res) => {
    res.json(await revokeStaffAccess(getAuth(req)))
  })

  return router
}
