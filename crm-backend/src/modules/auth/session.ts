/**
 * Sessiya: yaratish, tekshirish, bekor qilish.
 *
 * - Token — 32 bayt tasodifiy son (base64url), faqat httpOnly cookie'da. Bazada — SHA-256 xeshi.
 * - Faol bo'lmasa 7 kunda tugaydi (har kirishda uzayadi), lekin kirgandan keyin 30 kundan oshmaydi.
 * - Xodim bloklansa yoki o'chirib tashlansa — keyingi so'rovdayoq sessiya o'chadi.
 * - JWT emas: sessiyani istalgan payt serverda bekor qilish mumkin (bloklash, chiqish).
 */
import { createHash, randomBytes } from "node:crypto"

import type { CookieOptions, Request, Response } from "express"
import type { Types } from "mongoose"

import type { Permission } from "../../config/rbac.ts"
import { readCookie } from "../../http/cookies.ts"
import { User, type UserRecord } from "../users/user.model.ts"
import { getEffectivePermissions } from "./permissions.ts"
import { Session } from "./session.model.ts"

export const SESSION_COOKIE = "crm_session"

const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS
export const SESSION_IDLE_MS = 7 * DAY_MS
export const SESSION_MAX_MS = 30 * DAY_MS
/** `lastSeenAt` har so'rovda emas, shu oraliqda bir marta yangilanadi (bazaga ortiqcha yozuv yo'q). */
const TOUCH_INTERVAL_MS = 5 * MINUTE_MS

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

export type SessionUserRecord = Omit<UserRecord, "passwordHash">

export interface AuthContext {
  sessionId: string
  user: SessionUserRecord
  /** Samarali ruxsatlar: rol + topshirilgan huquq. */
  permissions: Permission[]
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex")

export function cookieOptions(secure: boolean): CookieOptions {
  // Muddatni server boshqaradi; cookie eng uzoq muddatgacha yashaydi.
  return { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: SESSION_MAX_MS }
}

/** Cookie'dagi token (formati noto'g'ri bo'lsa — yo'q deb hisoblanadi, bazaga so'rov ketmaydi). */
export function readSessionToken(req: Request): string | null {
  const token = readCookie(req, SESSION_COOKIE)
  return token && TOKEN_PATTERN.test(token) ? token : null
}

export function setSessionCookie(res: Response, token: string, secure: boolean): void {
  res.cookie(SESSION_COOKIE, token, cookieOptions(secure))
}

export function clearSessionCookie(res: Response, secure: boolean): void {
  const { maxAge: _maxAge, ...options } = cookieOptions(secure)
  res.clearCookie(SESSION_COOKIE, options)
}

export interface SessionMeta {
  ip: string | null
  userAgent: string | null
}

export async function createSession(userId: Types.ObjectId, meta: SessionMeta, now = new Date()): Promise<string> {
  const token = randomBytes(32).toString("base64url")
  await Session.create({
    _id: hashToken(token),
    userId,
    expiresAt: new Date(now.getTime() + SESSION_IDLE_MS),
    lastSeenAt: now,
    ip: meta.ip?.slice(0, 64) ?? null,
    userAgent: meta.userAgent?.slice(0, 300) ?? null,
  })
  return token
}

export async function deleteSession(token: string): Promise<void> {
  await Session.deleteOne({ _id: hashToken(token) })
}

/** Token bo'yicha amaldagi sessiya va xodim. Yaroqsiz bo'lsa — sessiya o'chiriladi, `null`. */
export async function resolveSession(token: string, now = new Date()): Promise<AuthContext | null> {
  const sessionId = hashToken(token)
  const session = await Session.findById(sessionId).lean()
  if (!session) return null

  const user = session.expiresAt > now ? await User.findById(session.userId).lean() : null
  if (!user || !user.isActive) {
    await Session.deleteOne({ _id: sessionId })
    return null
  }

  if (now.getTime() - session.lastSeenAt.getTime() >= TOUCH_INTERVAL_MS) {
    const expiresAt = Math.min(now.getTime() + SESSION_IDLE_MS, session.createdAt.getTime() + SESSION_MAX_MS)
    await Session.updateOne({ _id: sessionId }, { $set: { lastSeenAt: now, expiresAt: new Date(expiresAt) } })
  }

  return { sessionId, user, permissions: await getEffectivePermissions(user) }
}
