import type { DelegablePermission, Role } from "@/config/rbac"
import type { User } from "@/modules/auth/types"
import type { BaseEntity, ID, ISODateString, ListParams } from "@/services/core/types"

export type { Role, User }

/**
 * Ro‘yxatdagi holat:
 * - active — ishlayapti (kamida bir marta kirgan);
 * - invited — qo‘shilgan, lekin hali tizimga kirmagan (parolni backend yuboradi);
 * - blocked — bloklangan (xodim o‘chirilmaydi).
 */
export type UserStatus = "active" | "invited" | "blocked"

export const USER_STATUSES: readonly UserStatus[] = ["active", "invited", "blocked"]

export interface UserListParams extends ListParams<"fullName" | "createdAt" | "lastLoginAt"> {
  role?: Role
  status?: UserStatus
  /** Eski filtr (sotuv menejerlari ro‘yxati uchun): faqat aktiv / faqat bloklangan. */
  isActive?: boolean
}

export interface UserInput {
  fullName: string
  email: string
  phone: string
  role: Role
}

/** Bloklashdan oldin ko‘rsatiladi: sotuv menejeriga biriktirilgan aktiv markazlar va ochiq lidlar. */
export interface UserAssignments {
  centers: number
  openLeads: number
}

/**
 * Xodimlarni boshqarish huquqi kimda. Odatda — faqat direktor.
 * Direktor tasdiqlasa, huquq bitta IT xodimiga qo‘shimcha topshiriladi (direktorda ham qoladi).
 */
export interface StaffAccess {
  delegatedTo: ID | null
  delegatedToName: string | null
  delegatedAt: ISODateString | null
  delegatedById: ID | null
  delegatedByName: string | null
  permissions: DelegablePermission[]
}

export type StaffActivityKind =
  | "created"
  | "updated"
  | "role_changed"
  | "blocked"
  | "unblocked"
  | "access_granted"
  | "access_revoked"

/** Xodimlar bo‘yicha o‘zgarishlar tarixi (kim, kimni, nima qildi). */
export interface StaffActivity extends BaseEntity {
  kind: StaffActivityKind
  actorId: ID
  actorName: string
  targetId: ID
  targetName: string
  /** Masalan: { from: "sales", to: "it" } yoki { reason: "..." }. */
  params: Record<string, string>
}
