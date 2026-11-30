/**
 * Auth (docs/API.md → "Auth"):
 *   POST /api/auth/login   → SessionUser + cookie. Noto'g'ri → 401, bloklangan → 403, ko'p urinish → 429
 *   POST /api/auth/logout  → 204 (sessiya bo'lmasa ham)
 *   GET  /api/auth/me      → SessionUser yoki 401
 */
import { Router } from "express"
import { z } from "zod"

import type { Permission, Role } from "../../config/rbac.ts"
import { AppError } from "../../http/errors.ts"
import { parseOrThrow } from "../../http/validate.ts"
import { User } from "../users/user.model.ts"
import { createLoginLimiter, type LoginLimiter } from "./login-limiter.ts"
import { getAuth, requireAuth } from "./middleware.ts"
import { verifyPassword } from "./password.ts"
import { getEffectivePermissions } from "./permissions.ts"
import {
  clearSessionCookie,
  createSession,
  deleteSession,
  readSessionToken,
  setSessionCookie,
  type SessionUserRecord,
} from "./session.ts"

/** Panelning `SessionUser` tipi (crm-sotuv-paneli/src/modules/auth/types.ts). */
export interface SessionUser {
  _id: string
  fullName: string
  email: string
  role: Role
  permissions: Permission[]
}

function toSessionUser(user: SessionUserRecord, permissions: Permission[]): SessionUser {
  return { _id: user._id.toHexString(), fullName: user.fullName, email: user.email, role: user.role, permissions }
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254).pipe(z.email()),
  // Juda uzun "parol" bilan serverni band qilib bo'lmasin.
  password: z.string().min(1).max(256),
})

export interface AuthRouterOptions {
  cookieSecure: boolean
  limiter?: LoginLimiter
}

export function authRouter({ cookieSecure, limiter = createLoginLimiter() }: AuthRouterOptions): Router {
  const router = Router()

  router.post("/login", async (req, res) => {
    const { email, password } = parseOrThrow(loginSchema, req.body)
    const ip = req.ip ?? "unknown"

    const retryAfter = await limiter.retryAfter(email, ip)
    if (retryAfter !== null) {
      res.setHeader("Retry-After", String(retryAfter))
      throw new AppError("too_many_requests")
    }

    const user = await User.findOne({ email }).select("+passwordHash").lean()
    // Hisob yo'q bo'lsa ham parol tekshiruvi bajariladi — email borligi javob vaqtidan bilinmaydi.
    const valid = await verifyPassword(password, user?.passwordHash)
    if (!user || !valid) {
      await limiter.recordFailure(email, ip)
      throw new AppError("unauthorized")
    }
    if (!user.isActive) throw new AppError("forbidden")

    await limiter.reset(email)
    // Shu brauzerdagi oldingi sessiya bekor qilinadi (bir brauzer — bitta sessiya).
    const previous = readSessionToken(req)
    if (previous) await deleteSession(previous)

    const now = new Date()
    const token = await createSession(user._id, { ip, userAgent: req.get("user-agent") ?? null }, now)
    // Kirish vaqti `updatedAt` ni o'zgartirmaydi (tahrirlash formasi bundan qayta ochilmasin).
    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: now } }, { timestamps: false })

    setSessionCookie(res, token, cookieSecure)
    const { passwordHash: _passwordHash, ...profile } = user
    res.json(toSessionUser(profile, await getEffectivePermissions(user)))
  })

  router.post("/logout", async (req, res) => {
    const token = readSessionToken(req)
    if (token) await deleteSession(token)
    clearSessionCookie(res, cookieSecure)
    res.status(204).end()
  })

  router.get("/me", requireAuth, (req, res) => {
    const { user, permissions } = getAuth(req)
    res.json(toSessionUser(user, permissions))
  })

  return router
}
