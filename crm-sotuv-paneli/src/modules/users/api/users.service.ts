import type { ID, Paginated } from "@/services/core/types"

import type {
  StaffAccess,
  StaffActivity,
  User,
  UserAssignments,
  UserInput,
  UserListParams,
} from "../types"

export type { UserInput, UserListParams }

/**
 * Xodimlar service shartnomasi.
 *
 * Ruxsatlar:
 * - `users:manage` — direktor; direktor topshirgan bo‘lsa — bitta IT xodimi ham;
 * - `users:delegate` — faqat direktor: huquqni IT xodimiga topshirish / qaytarib olish.
 *
 * Qoidalar (backend ham shunday tekshirishi kerak):
 * - xodim O‘CHIRILMAYDI — faqat sabab bilan bloklanadi;
 * - o‘zini bloklash yoki o‘z rolini o‘zgartirish mumkin emas → `conflict`;
 * - oxirgi aktiv direktorni bloklash yoki rolini o‘zgartirish mumkin emas → `conflict`;
 * - huquq topshirilgan IT xodimi direktor hisobini o‘zgartira olmaydi va direktor rolini bera olmaydi → `forbidden`;
 * - parol va kirish ma’lumotlari faqat backend'da (frontend ularni ko‘rmaydi).
 */
export interface UsersService {
  list(params?: UserListParams): Promise<Paginated<User>>
  getById(id: ID): Promise<User>
  /** Yangi xodim "taklif qilingan" holatda (`lastLoginAt: null`) — parolni backend yuboradi. */
  create(input: UserInput): Promise<User>
  update(id: ID, input: Partial<UserInput>): Promise<User>
  block(id: ID, reason: string): Promise<User>
  unblock(id: ID): Promise<User>
  /** Bloklashdan oldin: xodimga biriktirilgan aktiv markazlar va ochiq lidlar soni. */
  getAssignments(id: ID): Promise<UserAssignments>
  getStaffAccess(): Promise<StaffAccess>
  /** Faqat direktor (`users:delegate`): aktiv IT xodimiga topshiradi. Avvalgisi bo‘lsa — almashtiriladi. */
  grantStaffAccess(userId: ID): Promise<StaffAccess>
  revokeStaffAccess(): Promise<StaffAccess>
  /** Xodimlar bo‘yicha so‘nggi o‘zgarishlar (eng yangisi birinchi). */
  listActivity(limit?: number): Promise<StaffActivity[]>
}
