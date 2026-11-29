import { DELEGABLE_PERMISSIONS, DELEGATION_TARGET_ROLES, ROLES } from "@/config/rbac"
import { AppError } from "@/services/core/errors"
import type { ID } from "@/services/core/types"
import { getStaffAccess, isDelegatedManager } from "@/services/mock/access"
import { requireAny, withRequest } from "@/services/mock/context"
import { findUserName, saveDb, type MockDatabase, type UserRecord } from "@/services/mock/db"
import { clone, matchesSearch, newObjectId, nowIso, paginate, sortItems } from "@/services/mock/utils"

import { getUserStatus } from "../lib/status"
import type { StaffAccess, StaffActivity, StaffActivityKind, UserInput } from "../types"
import type { UsersService } from "./users.service"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE = /^\+998 \d{2} \d{3} \d{2} \d{2}$/

function findUser(db: MockDatabase, id: ID): UserRecord {
  const user = db.users.find((u) => u._id === id)
  if (!user) throw new AppError("not_found")
  return user
}

function validateUserInput(db: MockDatabase, input: Partial<UserInput>, partial: boolean, selfId?: ID) {
  const errors: Record<string, string> = {}
  if (!partial || input.fullName !== undefined) if ((input.fullName?.trim().length ?? 0) < 3) errors.fullName = "required"
  if (!partial || input.phone !== undefined) if (!PHONE.test(input.phone?.trim() ?? "")) errors.phone = "invalid"
  if (!partial || input.email !== undefined) if (!EMAIL.test(input.email?.trim() ?? "")) errors.email = "invalid"
  if (!partial || input.role !== undefined) if (!ROLES.includes(input.role!)) errors.role = "invalid"
  if (Object.keys(errors).length > 0) throw new AppError("validation", undefined, errors)

  const email = input.email?.trim().toLowerCase()
  if (email && db.users.some((u) => u._id !== selfId && u.email.toLowerCase() === email)) {
    throw new AppError("conflict", undefined, { email: "duplicate" })
  }
}

/** Huquq topshirilgan IT xodimi direktor hisoblariga tegolmaydi va direktor rolini berolmaydi. */
function guardDelegated(db: MockDatabase, actor: UserRecord, target: UserRecord | null, nextRole?: UserInput["role"]) {
  if (!isDelegatedManager(db, actor)) return
  if (target?.role === "director" || nextRole === "director") throw new AppError("forbidden")
}

const activeDirectors = (db: MockDatabase) => db.users.filter((u) => u.role === "director" && u.isActive)

function logActivity(db: MockDatabase, actor: UserRecord, target: UserRecord, kind: StaffActivityKind, params: Record<string, string> = {}) {
  const at = nowIso()
  db.staffActivities ??= []
  db.staffActivities.push({ _id: newObjectId(), kind, actorId: actor._id, targetId: target._id, params, createdAt: at, updatedAt: at })
}

/** Huquq egasi bloklansa yoki IT rolidan chiqsa — topshirish avtomatik bekor bo‘ladi. */
function dropAccessIfIneligible(db: MockDatabase, actor: UserRecord, target: UserRecord) {
  const access = getStaffAccess(db)
  if (access.delegatedTo !== target._id) return
  if (target.isActive && DELEGATION_TARGET_ROLES.includes(target.role)) return
  Object.assign(access, { delegatedTo: null, delegatedAt: null, delegatedById: null })
  logActivity(db, actor, target, "access_revoked", { auto: "true" })
}

function toStaffAccess(db: MockDatabase): StaffAccess {
  const access = getStaffAccess(db)
  return {
    delegatedTo: access.delegatedTo,
    delegatedToName: access.delegatedTo ? findUserName(db, access.delegatedTo) : null,
    delegatedAt: access.delegatedAt,
    delegatedById: access.delegatedById,
    delegatedByName: access.delegatedById ? findUserName(db, access.delegatedById) : null,
    permissions: access.delegatedTo ? [...DELEGABLE_PERMISSIONS] : [],
  }
}

export const usersMockService: UsersService = {
  list(params = {}) {
    return withRequest((db, user) => {
      requireAny(user, "users:manage")
      let rows = db.users
      if (params.role) rows = rows.filter((u) => u.role === params.role)
      if (params.isActive !== undefined) rows = rows.filter((u) => u.isActive === params.isActive)
      if (params.status) rows = rows.filter((u) => getUserStatus(u) === params.status)
      rows = rows.filter((u) => matchesSearch(params.search, u.fullName, u.email, u.phone))
      const sortBy = params.sortBy ?? "fullName"
      rows = sortItems(rows, (u) => u[sortBy], params.sortOrder ?? (sortBy === "fullName" ? "asc" : "desc"))
      const page = paginate(rows, params)
      return { ...page, items: clone(page.items) }
    })
  },

  getById(id) {
    return withRequest((db, user) => {
      requireAny(user, "users:manage")
      return clone(findUser(db, id))
    })
  },

  create(input) {
    return withRequest((db, user) => {
      requireAny(user, "users:manage")
      guardDelegated(db, user, null, input.role)
      validateUserInput(db, input, false)
      const at = nowIso()
      const record: UserRecord = {
        _id: newObjectId(),
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        role: input.role,
        isActive: true,
        lastLoginAt: null,
        blockedReason: null,
        blockedAt: null,
        createdAt: at,
        updatedAt: at,
      }
      db.users.push(record)
      logActivity(db, user, record, "created", { role: record.role })
      saveDb()
      return clone(record)
    })
  },

  update(id, input) {
    return withRequest((db, user) => {
      requireAny(user, "users:manage")
      const record = findUser(db, id)
      guardDelegated(db, user, record, input.role)
      validateUserInput(db, input, true, id)
      const roleChanged = input.role !== undefined && input.role !== record.role
      // O‘z rolini o‘zgartirib, boshqaruvdan chiqib qolmaslik uchun.
      if (roleChanged && record._id === user._id) throw new AppError("conflict", undefined, { role: "self" })
      if (roleChanged && record.role === "director" && record.isActive && activeDirectors(db).length <= 1) {
        throw new AppError("conflict", undefined, { role: "last_director" })
      }
      const previousRole = record.role
      const changedFields = (["fullName", "email", "phone"] as const).filter(
        (key) => input[key] !== undefined && input[key]!.trim() !== record[key]
      )
      if (input.fullName !== undefined) record.fullName = input.fullName.trim()
      if (input.email !== undefined) record.email = input.email.trim().toLowerCase()
      if (input.phone !== undefined) record.phone = input.phone.trim()
      if (input.role !== undefined) record.role = input.role
      record.updatedAt = nowIso()
      if (changedFields.length > 0) logActivity(db, user, record, "updated", { fields: changedFields.join(",") })
      if (roleChanged) {
        logActivity(db, user, record, "role_changed", { from: previousRole, to: record.role })
        dropAccessIfIneligible(db, user, record)
      }
      saveDb()
      return clone(record)
    })
  },

  block(id, reason) {
    return withRequest((db, user) => {
      requireAny(user, "users:manage")
      const record = findUser(db, id)
      guardDelegated(db, user, record)
      if (record._id === user._id) throw new AppError("conflict", undefined, { isActive: "self" })
      if (!record.isActive) throw new AppError("conflict")
      if (!reason || reason.trim().length < 3) throw new AppError("validation", undefined, { reason: "required" })
      if (record.role === "director" && activeDirectors(db).length <= 1) {
        throw new AppError("conflict", undefined, { isActive: "last_director" })
      }
      const at = nowIso()
      Object.assign(record, { isActive: false, blockedReason: reason.trim(), blockedAt: at, updatedAt: at })
      logActivity(db, user, record, "blocked", { reason: reason.trim() })
      dropAccessIfIneligible(db, user, record)
      saveDb()
      return clone(record)
    })
  },

  unblock(id) {
    return withRequest((db, user) => {
      requireAny(user, "users:manage")
      const record = findUser(db, id)
      guardDelegated(db, user, record)
      if (record.isActive) throw new AppError("conflict")
      Object.assign(record, { isActive: true, blockedReason: null, blockedAt: null, updatedAt: nowIso() })
      logActivity(db, user, record, "unblocked")
      saveDb()
      return clone(record)
    })
  },

  getAssignments(id) {
    return withRequest((db, user) => {
      requireAny(user, "users:manage")
      const record = findUser(db, id)
      return {
        centers: db.centers.filter((c) => c.managerId === record._id && c.status === "active").length,
        openLeads: db.leads.filter((l) => l.managerId === record._id && l.stage !== "won" && l.stage !== "lost").length,
      }
    })
  },

  getStaffAccess() {
    return withRequest((db, user) => {
      requireAny(user, "users:manage", "users:delegate")
      return toStaffAccess(db)
    })
  },

  grantStaffAccess(userId) {
    return withRequest((db, user) => {
      requireAny(user, "users:delegate")
      const target = findUser(db, userId)
      if (!target.isActive || !DELEGATION_TARGET_ROLES.includes(target.role)) {
        throw new AppError("validation", undefined, { userId: "invalid" })
      }
      const access = getStaffAccess(db)
      if (access.delegatedTo === target._id) throw new AppError("conflict")
      if (access.delegatedTo) {
        logActivity(db, user, findUser(db, access.delegatedTo), "access_revoked", { replaced: "true" })
      }
      Object.assign(access, { delegatedTo: target._id, delegatedAt: nowIso(), delegatedById: user._id })
      logActivity(db, user, target, "access_granted")
      saveDb()
      return toStaffAccess(db)
    })
  },

  revokeStaffAccess() {
    return withRequest((db, user) => {
      requireAny(user, "users:delegate")
      const access = getStaffAccess(db)
      if (!access.delegatedTo) throw new AppError("conflict")
      logActivity(db, user, findUser(db, access.delegatedTo), "access_revoked")
      Object.assign(access, { delegatedTo: null, delegatedAt: null, delegatedById: null })
      saveDb()
      return toStaffAccess(db)
    })
  },

  listActivity(limit = 20) {
    return withRequest((db, user) => {
      requireAny(user, "users:manage")
      const items: StaffActivity[] = (db.staffActivities ?? []).map((record) => ({
        ...record,
        actorName: findUserName(db, record.actorId),
        targetName: findUserName(db, record.targetId),
      }))
      return clone(sortItems(items, (a) => a.createdAt, "desc").slice(0, Math.min(Math.max(limit, 1), 100)))
    })
  },
}
