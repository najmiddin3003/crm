/**
 * Sahifa manzillari va ularga kirish qoidalari (yagona manba).
 * Proxy (server), sahifa himoyasi (client) va menyu shu qoidalardan foydalanadi.
 */
import type { Permission } from "./rbac"

export const ROUTES = {
  home: "/",
  login: "/login",
  dashboard: "/dashboard",
  forbidden: "/forbidden",
  centers: "/centers",
  sales: "/sales",
  infrastructure: "/infrastructure",
  finance: "/finance",
  users: "/users",
  settings: "/settings",
} as const

/** Dinamik sahifa manzillari. */
export const paths = {
  center: (id: string) => `${ROUTES.centers}/${id}`,
  centerEdit: (id: string) => `${ROUTES.centers}/${id}/edit`,
  newCenter: `${ROUTES.centers}/new`,
  servers: `${ROUTES.infrastructure}/servers`,
  server: (id: string) => `${ROUTES.infrastructure}/servers/${id}`,
  serverEdit: (id: string) => `${ROUTES.infrastructure}/servers/${id}/edit`,
  newServer: `${ROUTES.infrastructure}/servers/new`,
  domains: (search?: string) =>
    `${ROUTES.infrastructure}/domains${search ? `?search=${encodeURIComponent(search)}` : ""}`,
  tasks: `${ROUTES.infrastructure}/tasks`,
  lead: (id: string) => `${ROUTES.sales}/leads/${id}`,
  leadEdit: (id: string) => `${ROUTES.sales}/leads/${id}/edit`,
  newLead: `${ROUTES.sales}/leads/new`,
} as const

/** Login talab qilinmaydigan sahifalar. */
export const PUBLIC_PATHS: readonly string[] = [ROUTES.login]

interface RouteRule {
  /** Shu prefiks bilan boshlanadigan barcha sahifalar. */
  prefix: string
  /** Kamida bittasi bo‘lishi kerak. */
  anyOf: readonly Permission[]
}

/** Uzunroq (aniqroq) prefiks ustun turadi. Qoidasi yo‘q sahifa — har qanday tizimga kirgan foydalanuvchi uchun. */
const RULES: RouteRule[] = [
  { prefix: "/centers/new", anyOf: ["centers:create"] },
  { prefix: "/infrastructure/servers/new", anyOf: ["infrastructure:manage"] },
  { prefix: "/sales/leads/new", anyOf: ["leads:manage:own"] },
  { prefix: ROUTES.centers, anyOf: ["centers:view:all", "centers:view:own"] },
  { prefix: ROUTES.sales, anyOf: ["leads:view:all", "leads:view:own"] },
  { prefix: ROUTES.infrastructure, anyOf: ["infrastructure:view"] },
  { prefix: ROUTES.finance, anyOf: ["finance:view"] },
  { prefix: ROUTES.users, anyOf: ["users:manage"] },
  { prefix: ROUTES.settings, anyOf: ["settings:manage"] },
]
const ROUTE_RULES: readonly RouteRule[] = RULES.sort((a, b) => b.prefix.length - a.prefix.length)

function matchesPrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => matchesPrefix(pathname, path))
}

/** `permissions` — samarali ruxsatlar (`resolvePermissions` yoki sessiyadagi `user.permissions`). */
export function canAccessPath(permissions: readonly Permission[], pathname: string): boolean {
  const rule = ROUTE_RULES.find((r) => matchesPrefix(pathname, r.prefix))
  return !rule || rule.anyOf.some((permission) => permissions.includes(permission))
}

/** Tizimga kirgandan keyin ochiladigan sahifa. */
export function getHomePath(): string {
  return ROUTES.dashboard
}

/**
 * Login'dan keyin qaytish manzili (`?next=`). Faqat ichki manzillar qabul qilinadi —
 * "open redirect" (begona saytga yo‘naltirish) hujumidan himoya.
 */
export function getSafeNextPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null
  if (isPublicPath(value.split("?")[0])) return null
  return value
}
