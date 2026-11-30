import type { NextRequest } from "next/server"

import { env } from "@/config/env"
import { resolvePermissions, ROLES, type Permission, type Role } from "@/config/rbac"
import { DEMO_GRANTS_COOKIE, DEMO_ROLE_COOKIE, DEMO_SESSION_COOKIE } from "@/services/mock/session"

/** Backend'ning httpOnly sessiya cookie'si (API rejimi). Qiymatini faqat backend tekshiradi. */
export const API_SESSION_COOKIE = "crm_session"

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
 * Proxy uchun sessiyani cookie'dan "optimistik" o‘qish — bazaga va backendga murojaat qilinmaydi
 * (Next.js tavsiyasi: proxy har bir so‘rovda ishlaydi, sekin tekshiruvlar bo‘lmasligi kerak).
 *
 * Rol va ruxsatlar `crm_demo_*` cookie'laridan — bu faqat menyu/sahifa uchun "ishora", himoya emas.
 * API rejimida backend sessiyasi (`crm_session`) ham bo‘lishi shart: chiqib ketilgan yoki muddati
 * tugagan bo‘lsa, sahifa ochilmasdan login'ga qaytadi. Haqiqiy tekshiruv — backend'da, har so‘rovda.
 */
export function readProxySession(request: NextRequest): ProxySession | null {
  if (env.dataSource === "api" && !request.cookies.has(API_SESSION_COOKIE)) return null
  const userId = request.cookies.get(DEMO_SESSION_COOKIE)?.value
  const role = request.cookies.get(DEMO_ROLE_COOKIE)?.value
  if (!userId || !isRole(role)) return null
  const grants = request.cookies.get(DEMO_GRANTS_COOKIE)?.value?.split(",").filter(Boolean) ?? []
  return { userId, role, permissions: resolvePermissions(role, grants) }
}
