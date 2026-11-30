/**
 * So'rovdagi sessiyani aniqlash va ruxsatni tekshirish.
 *
 *   api.use(sessionMiddleware(...))                   — req.auth (kirgan bo'lsa)
 *   router.get("/", requirePermission("centers:view"), handler)
 *
 * Ruxsat har doim samarali ruxsatlar (`req.auth.permissions`) bo'yicha — rol nomi bo'yicha emas.
 */
import type { Request, RequestHandler } from "express"

import type { Permission } from "../../config/rbac.ts"
import { AppError } from "../../http/errors.ts"
import { clearSessionCookie, readSessionToken, resolveSession, type AuthContext } from "./session.ts"

declare global {
  // Express'ning `Request` tipini kengaytirish (faqat tip, kodga ta'sir qilmaydi).
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Kirgan xodim (sessiya bo'lsa). `requireAuth` dan keyin — albatta bor. */
      auth?: AuthContext
    }
  }
}

export function sessionMiddleware({ cookieSecure }: { cookieSecure: boolean }): RequestHandler {
  return async (req, res, next) => {
    const token = readSessionToken(req)
    if (token) {
      const auth = await resolveSession(token)
      if (auth) req.auth = auth
      else clearSessionCookie(res, cookieSecure) // eskirgan cookie brauzerda qolmasin
    }
    next()
  }
}

/** Kirgan xodim (handler ichida, `requireAuth` dan keyin). */
export function getAuth(req: Request): AuthContext {
  if (!req.auth) throw new AppError("unauthorized")
  return req.auth
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  next(req.auth ? undefined : new AppError("unauthorized"))
}

/** Kamida bitta ruxsat kerak. Kirmagan — 401, ruxsat yo'q — 403. */
export function requirePermission(...anyOf: [Permission, ...Permission[]]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) return next(new AppError("unauthorized"))
    const allowed = anyOf.some((permission) => req.auth!.permissions.includes(permission))
    next(allowed ? undefined : new AppError("forbidden"))
  }
}
