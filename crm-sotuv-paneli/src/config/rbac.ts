/**
 * RBAC — rollar va ruxsatlar (yagona manba).
 *
 * Frontend: menyu, sahifa va tugmalarni ko‘rsatish/yashirish (3-bosqich).
 * Mock service: ma’lumotni rol bo‘yicha filtrlaydi — xuddi backend kabi.
 * Backend: API darajasida AYNAN SHU jadval bo‘yicha tekshirilishi kerak.
 * Frontenddagi tekshiruv faqat qulaylik uchun; haqiqiy himoya — backend.
 */

export const ROLES = ["director", "it", "sales"] as const
export type Role = (typeof ROLES)[number]

export const PERMISSIONS = [
  // Moliya: g‘azna, tushum, daromad, hisobotlar
  "finance:view",
  "finance:manage",
  // Markazlar
  "centers:view:all", // barcha markazlar ro‘yxati
  "centers:view:own", // faqat o‘ziga biriktirilgan markazlar
  "centers:contact:view", // markaz mas’ul shaxsining ismi, telefoni, email'i
  "centers:business:view", // biriktirilgan menejer, izohlar, lid
  "centers:create",
  "centers:edit:own", // o‘z markazining asosiy ma’lumotlari va xizmat muddati
  "centers:service:manage", // istalgan markazning xizmat muddatini uzaytirish
  "centers:toggle-status", // aktiv / noaktiv
  "centers:technical:view", // domen, server, IP, CRM holati
  "centers:technical:manage",
  // IT: VPS, monitoring, domen, SSL, vazifalar
  "infrastructure:view",
  "infrastructure:manage",
  // Sotuv: lidlar
  "leads:view:all",
  "leads:view:own",
  "leads:manage:own",
  // Xodimlar va rollar
  "users:manage",
  "users:delegate", // xodimlarni boshqarish huquqini IT xodimiga topshirish / qaytarib olish
  // Telegram va texnik sozlamalar
  "settings:manage",
] as const
export type Permission = (typeof PERMISSIONS)[number]

/** Tasdiqlangan ruxsatlar jadvali (CLAUDE.md ga qarang). */
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  director: [
    "finance:view",
    "finance:manage",
    "centers:view:all",
    "centers:contact:view",
    "centers:business:view",
    "centers:service:manage",
    "centers:toggle-status",
    "centers:technical:view",
    "leads:view:all",
    "users:manage",
    "users:delegate",
  ],
  it: [
    "centers:view:all",
    "centers:contact:view",
    "centers:technical:view",
    "centers:technical:manage",
    "infrastructure:view",
    "infrastructure:manage",
    "settings:manage",
  ],
  sales: [
    "centers:view:own",
    "centers:contact:view",
    "centers:business:view",
    "centers:create",
    "centers:edit:own",
    "leads:view:own",
    "leads:manage:own",
  ],
}

/**
 * Topshirish mumkin bo‘lgan huquqlar: direktor tasdiqlasa, ma’lum bir xodimga qo‘shimcha beriladi.
 * Hozircha faqat xodimlarni boshqarish va faqat IT xodimiga.
 */
export const DELEGABLE_PERMISSIONS = ["users:manage"] as const satisfies readonly Permission[]
export type DelegablePermission = (typeof DELEGABLE_PERMISSIONS)[number]
export const DELEGATION_TARGET_ROLES: readonly Role[] = ["it"]

export function isDelegablePermission(value: string): value is DelegablePermission {
  return (DELEGABLE_PERMISSIONS as readonly string[]).includes(value)
}

/**
 * Samarali ruxsatlar = rol ruxsatlari + topshirilgan huquqlar (`grants`).
 * Backend `/auth/me` javobida aynan shu ro‘yxatni qaytarishi kerak.
 */
export function resolvePermissions(role: Role, grants: readonly string[] = []): Permission[] {
  const extra = DELEGATION_TARGET_ROLES.includes(role) ? grants.filter(isDelegablePermission) : []
  return [...new Set<Permission>([...ROLE_PERMISSIONS[role], ...extra])]
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission)
}

