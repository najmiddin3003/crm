import type { NextRequest } from "next/server"

import { resolvePermissions, ROLES, type Permission, type Role } from "@/config/rbac"
import { DEMO_GRANTS_COOKIE, DEMO_ROLE_COOKIE, DEMO_SESSION_COOKIE } from "@/services/mock/session"

export interface ProxySession {
  userId: string
  role: Role
  /** Samarali ruxsatlar: rol + topshirilgan huquqlar. */
  permissions: Permission[]
}

function isRole(value: string | undefined): value is Role {
  return !!value && (ROLES as readonly string[]).includes(value)
}

/**
 * Proxy uchun sessiyani cookie'dan "optimistik" o‘qish — bazaga murojaat qilinmaydi
 * (Next.js tavsiyasi: proxy har bir so‘rovda ishlaydi, sekin tekshiruvlar bo‘lmasligi kerak).
 *
 * REAL BACKEND ULANGANDA: bu yerda imzolangan sessiya tokeni (masalan, JWT) tekshiriladi
 * va rol token ichidan olinadi. Demo cookie'lariga ishonib bo‘lmaydi — ular faqat demo uchun.
 */
export function readProxySession(request: NextRequest): ProxySession | null {
  const userId = request.cookies.get(DEMO_SESSION_COOKIE)?.value
  const role = request.cookies.get(DEMO_ROLE_COOKIE)?.value
  if (!userId || !isRole(role)) return null
  const grants = request.cookies.get(DEMO_GRANTS_COOKIE)?.value?.split(",").filter(Boolean) ?? []
  return { userId, role, permissions: resolvePermissions(role, grants) }
}
