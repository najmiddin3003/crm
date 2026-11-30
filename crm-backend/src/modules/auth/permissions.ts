/**
 * Samarali ruxsatlar = rol ruxsatlari + direktor topshirgan huquq (docs/API.md → "Ruxsatlar").
 * Panelning demo rejimidagi hisob bilan bir xil (crm-sotuv-paneli: services/mock/access.ts).
 */
import {
  DELEGABLE_PERMISSIONS,
  DELEGATION_TARGET_ROLES,
  resolvePermissions,
  type DelegablePermission,
  type Permission,
} from "../../config/rbac.ts"
import { STAFF_ACCESS_ID, StaffAccess } from "../users/staff-access.model.ts"
import type { UserRecord } from "../users/user.model.ts"

type UserLike = Pick<UserRecord, "_id" | "role" | "isActive">

/** Shu xodimga topshirilgan huquqlar — faqat aktiv IT xodimi bo'lsa amal qiladi. */
export async function getGrants(user: UserLike): Promise<DelegablePermission[]> {
  if (!user.isActive || !DELEGATION_TARGET_ROLES.includes(user.role)) return []
  const access = await StaffAccess.findById(STAFF_ACCESS_ID).lean()
  return access?.delegatedTo?.equals(user._id) ? [...DELEGABLE_PERMISSIONS] : []
}

export async function getEffectivePermissions(user: UserLike): Promise<Permission[]> {
  return resolvePermissions(user.role, await getGrants(user))
}
