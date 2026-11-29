/**
 * Mock: samarali ruxsatlar (rol + direktor topshirgan huquq).
 * Real backend'da xuddi shu hisob `/auth/me` va har bir API so‘rovida bajariladi.
 */
import {
  DELEGABLE_PERMISSIONS,
  DELEGATION_TARGET_ROLES,
  resolvePermissions,
  type DelegablePermission,
  type Permission,
} from "@/config/rbac"

import type { MockDatabase, StaffAccessRecord, UserRecord } from "./db"

export function getStaffAccess(db: MockDatabase): StaffAccessRecord {
  db.staffAccess ??= { delegatedTo: null, delegatedAt: null, delegatedById: null }
  return db.staffAccess
}

/** Shu xodimga topshirilgan huquqlar (faqat aktiv IT xodimi bo‘lsa amal qiladi). */
export function getGrants(db: MockDatabase, user: UserRecord): DelegablePermission[] {
  const access = getStaffAccess(db)
  const eligible = user.isActive && DELEGATION_TARGET_ROLES.includes(user.role)
  return access.delegatedTo === user._id && eligible ? [...DELEGABLE_PERMISSIONS] : []
}

export function getEffectivePermissions(db: MockDatabase, user: UserRecord): Permission[] {
  return resolvePermissions(user.role, getGrants(db, user))
}

/** Huquq faqat topshirish orqali kelganmi (direktor emas, IT xodimi boshqaryapti). */
export function isDelegatedManager(db: MockDatabase, user: UserRecord): boolean {
  return getGrants(db, user).includes("users:manage")
}
