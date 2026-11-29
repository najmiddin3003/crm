import type { User, UserStatus } from "../types"

/** Ro‘yxatdagi holat: bloklangan / hali kirmagan (taklif yuborilgan) / aktiv. Backend ham shunday hisoblaydi. */
export function getUserStatus(user: Pick<User, "isActive" | "lastLoginAt">): UserStatus {
  if (!user.isActive) return "blocked"
  return user.lastLoginAt ? "active" : "invited"
}
