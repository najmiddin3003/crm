/**
 * Demo sessiya: foydalanuvchi ID'si va roli cookie'da saqlanadi.
 * Cookie bo‘lgani uchun Next.js proxy (src/proxy.ts) ham ularni o‘qib, sahifaga
 * kirishni server tomonida oldindan tekshira oladi.
 *
 * DIQQAT: bu faqat demo rejim uchun. Brauzer bu cookie'larni o‘zgartira oladi.
 * Real backend'da sessiya imzolangan (JWT) va httpOnly cookie bo‘ladi, rol esa
 * token ichidan o‘qiladi. Haqiqiy himoya — API darajasidagi tekshiruv.
 */
import type { Role } from "@/config/rbac"

export const DEMO_SESSION_COOKIE = "crm_demo_session"
export const DEMO_ROLE_COOKIE = "crm_demo_role"
/** Direktor topshirgan qo‘shimcha huquqlar (vergul bilan). Proxy menyu/sahifa tekshiruvi uchun o‘qiydi. */
export const DEMO_GRANTS_COOKIE = "crm_demo_grants"

const MAX_AGE_SECONDS = 7 * 24 * 60 * 60

// Brauzerdan tashqarida (masalan, test skriptlarida) — xotirada.
let memorySession: { userId: string; role: Role; grants: string[] } | null = null

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

function setCookie(name: string, value: string, maxAge: number) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`
}

export function readSessionUserId(): string | null {
  if (typeof document === "undefined") return memorySession?.userId ?? null
  return readCookie(DEMO_SESSION_COOKIE)
}

export function writeSession(userId: string, role: Role, grants: readonly string[] = []) {
  if (typeof document === "undefined") {
    memorySession = { userId, role, grants: [...grants] }
    return
  }
  setCookie(DEMO_SESSION_COOKIE, userId, MAX_AGE_SECONDS)
  setCookie(DEMO_ROLE_COOKIE, role, MAX_AGE_SECONDS)
  setCookie(DEMO_GRANTS_COOKIE, grants.join(","), grants.length ? MAX_AGE_SECONDS : 0)
}

export function clearSession() {
  if (typeof document === "undefined") {
    memorySession = null
    return
  }
  setCookie(DEMO_SESSION_COOKIE, "", 0)
  setCookie(DEMO_ROLE_COOKIE, "", 0)
  setCookie(DEMO_GRANTS_COOKIE, "", 0)
}
