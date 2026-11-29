import type { Permission, Role } from "@/config/rbac"
import type { BaseEntity, ID, ISODateString } from "@/services/core/types"

export type { Role }

/** Panel xodimi (o‘quv markazi xodimi EMAS). */
export interface User extends BaseEntity {
  fullName: string
  email: string
  phone: string
  role: Role
  isActive: boolean
  lastLoginAt: ISODateString | null
  /** Bloklangan bo‘lsa — sababi (majburiy) va sanasi. Xodim o‘chirilmaydi. */
  blockedReason: string | null
  blockedAt: ISODateString | null
}

/** Joriy sessiyadagi foydalanuvchi haqida minimal ma’lumot. */
export interface SessionUser {
  _id: ID
  fullName: string
  email: string
  role: Role
  /** Samarali ruxsatlar: rol ruxsatlari + direktor topshirgan huquqlar (backend hisoblaydi). */
  permissions: Permission[]
}
