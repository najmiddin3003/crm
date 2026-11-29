/**
 * Auth — real backend adapteri (docs/API.md → "Auth").
 *
 * Sessiya backend'ning httpOnly cookie'sida. Bu yerda yoziladigan `crm_demo_*` cookie'lar faqat
 * Next.js proxy uchun "ishora" (menyu/sahifa tezkor tekshiruvi) — himoya emas: haqiqiy ruxsatni
 * backend har bir so‘rovda tekshiradi.
 */
import { isDelegablePermission } from "@/config/rbac"
import { isAppError } from "@/services/core/errors"
import { http } from "@/services/core/http"
import { clearSession, writeSession } from "@/services/mock/session"

import type { SessionUser } from "../types"
import type { AuthService } from "./auth.service"

function rememberHint(user: SessionUser) {
  writeSession(user._id, user.role, user.permissions.filter(isDelegablePermission))
  return user
}

export const authApiService: AuthService = {
  async login(input) {
    return rememberHint(await http.post<SessionUser>("/auth/login", input))
  },

  async logout() {
    try {
      await http.post<void>("/auth/logout")
    } finally {
      clearSession()
    }
  },

  async getSession() {
    try {
      return rememberHint(await http.get<SessionUser>("/auth/me"))
    } catch (error) {
      if (isAppError(error) && error.code === "unauthorized") {
        clearSession()
        return null
      }
      throw error
    }
  },
}
