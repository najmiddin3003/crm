/**
 * Mock so‘rov konteksti: joriy foydalanuvchi va ruxsat tekshiruvi.
 * Real backend'da bu — API darajasidagi authentication + authorization middleware.
 */
import type { Permission } from "@/config/rbac"
import { AppError } from "@/services/core/errors"

import { getEffectivePermissions } from "./access"
import { getDb, type MockDatabase, type UserRecord } from "./db"
import { readSessionUserId } from "./session"
import { delay } from "./utils"

export function getCurrentUser(db: MockDatabase): UserRecord {
  const userId = readSessionUserId()
  const user = userId ? db.users.find((u) => u._id === userId) : undefined
  if (!user || !user.isActive) throw new AppError("unauthorized")
  return user
}

/** Samarali ruxsat: rol ruxsatlari + direktor topshirgan huquq (masalan, IT xodimiga xodimlarni boshqarish). */
export function can(user: UserRecord, permission: Permission): boolean {
  return getEffectivePermissions(getDb(), user).includes(permission)
}

/** Kamida bittasi bo‘lishi shart, aks holda 403. */
export function requireAny(user: UserRecord, ...permissions: Permission[]) {
  if (!permissions.some((permission) => can(user, permission))) {
    throw new AppError("forbidden")
  }
}

/**
 * Har bir mock so‘rovning umumiy qadami: kechikish → baza → joriy foydalanuvchi.
 */
export async function withRequest<T>(handler: (db: MockDatabase, user: UserRecord) => T): Promise<T> {
  await delay()
  const db = getDb()
  const user = getCurrentUser(db)
  return handler(db, user)
}
