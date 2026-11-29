import { AppError } from "@/services/core/errors"
import { getEffectivePermissions, getGrants } from "@/services/mock/access"
import { getDb, saveDb, type MockDatabase, type UserRecord } from "@/services/mock/db"
import { clearSession, readSessionUserId, writeSession } from "@/services/mock/session"
import { delay, nowIso } from "@/services/mock/utils"

import type { SessionUser } from "../types"
import type { AuthService } from "./auth.service"

/**
 * Demo rejimdagi barcha hisoblar uchun parol.
 * Real tizimda parollar faqat backend'da (hash ko‘rinishida) saqlanadi.
 */
export const DEMO_PASSWORD = "demo1234"

function toSessionUser(db: MockDatabase, user: UserRecord): SessionUser {
  return {
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    permissions: getEffectivePermissions(db, user),
  }
}

export const authMockService: AuthService = {
  async login({ email, password }) {
    await delay(300, 600)
    const db = getDb()
    const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase())
    // Email yoki parol — qaysi biri xato ekanini oshkor qilmaymiz.
    if (!user || password !== DEMO_PASSWORD) throw new AppError("unauthorized")
    if (!user.isActive) throw new AppError("forbidden")

    user.lastLoginAt = nowIso()
    saveDb()
    writeSession(user._id, user.role, getGrants(db, user))
    return toSessionUser(db, user)
  },

  async logout() {
    clearSession()
  },

  async getSession() {
    const userId = readSessionUserId()
    if (!userId) return null
    const db = getDb()
    const user = db.users.find((u) => u._id === userId)
    if (!user || !user.isActive) {
      clearSession()
      return null
    }
    // Rol yoki topshirilgan huquq o‘zgargan bo‘lsa (direktor tahrirlagan), cookie ham yangilanadi.
    writeSession(user._id, user.role, getGrants(db, user))
    return toSessionUser(db, user)
  },
}
