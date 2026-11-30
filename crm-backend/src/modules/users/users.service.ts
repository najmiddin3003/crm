/**
 * Xodimlar va xodimlarni boshqarish huquqi (docs/API.md → "Xodimlar"). Panelning demo rejimi
 * bilan bir xil ishlaydi (crm-sotuv-paneli/src/modules/users/api/users.mock.ts).
 *
 * - Xodim o'chirilmaydi — sabab bilan bloklanadi (sessiyalari darhol o'chadi).
 * - O'zini bloklash / o'z rolini o'zgartirish, yagona aktiv direktorni bloklash / rolini
 *   o'zgartirish → 409. Huquq topshirilgan IT xodimi direktorlarga tegolmaydi → 403.
 * - Huquq egasi bloklansa yoki IT rolidan chiqsa — topshirish avtomatik bekor bo'ladi.
 * - Har bir o'zgarish `staff_activities` ga yoziladi (o'zgarish bilan bitta tranzaksiyada).
 * - Parol bu yerda yo'q: yangi xodim "taklif qilingan" (`passwordHash: null`, `lastLoginAt: null`).
 */
import type { ClientSession, Types } from "mongoose"

import {
  DELEGABLE_PERMISSIONS,
  DELEGATION_TARGET_ROLES,
  ROLE_PERMISSIONS,
  type Permission,
  type Role,
} from "../../config/rbac.ts"
import { withTransaction } from "../../db/transaction.ts"
import { AppError } from "../../http/errors.ts"
import { pageWindow, type Paginated } from "../../http/list-query.ts"
import { searchRegex, uzCollator } from "../../lib/text.ts"
import { Session } from "../auth/session.model.ts"
import { Center } from "../centers/center.model.ts"
import { OPEN_LEAD_STAGES } from "../sales/constants.ts"
import { Lead } from "../sales/lead.model.ts"
import type { StaffActivityKind } from "./constants.ts"
import { STAFF_ACCESS_ID, StaffAccess, type StaffAccessRecord } from "./staff-access.model.ts"
import { StaffActivity, type StaffActivityRecord } from "./staff-activity.model.ts"
import { User, type UserRecord } from "./user.model.ts"
import type { CreateUserInput, UpdateUserInput, UserListQuery } from "./users.schemas.ts"

export type UserView = Omit<UserRecord, "passwordHash">

export interface Actor {
  user: { _id: Types.ObjectId; role: Role }
  permissions: readonly Permission[]
}

type Filter = Record<string, unknown>

const EDITABLE_FIELDS = ["fullName", "email", "phone"] as const

// --- Yordamchilar ---

/** Huquq rol orqali emas, faqat topshirish orqali kelgan (IT xodimi boshqaryapti). */
const isDelegatedManager = (actor: Actor) =>
  actor.permissions.includes("users:manage") && !ROLE_PERMISSIONS[actor.user.role].includes("users:manage")

/** Topshirilgan huquq bilan direktor hisobiga tegish yoki direktor rolini berish mumkin emas. */
function guardDelegated(actor: Actor, target: UserView | null, nextRole?: Role) {
  if (!isDelegatedManager(actor)) return
  if (target?.role === "director" || nextRole === "director") throw new AppError("forbidden")
}

async function findUser(id: Types.ObjectId, session?: ClientSession): Promise<UserView> {
  const user = await User.findById(id, null, { session }).lean()
  if (!user) throw new AppError("not_found")
  return user
}

async function assertEmailFree(email: string | undefined, selfId: Types.ObjectId | null, session: ClientSession) {
  if (!email) return
  const taken = await User.exists({ email, ...(selfId ? { _id: { $ne: selfId } } : {}) }).session(session)
  if (taken) throw new AppError("conflict", undefined, { email: "duplicate" })
}

const isDuplicateKey = (error: unknown) => (error as { code?: unknown } | null)?.code === 11000

/**
 * Xodimlar bo'yicha har bir o'zgarish tranzaksiyasi shu hujjatga yozadi — parallel o'zgarishlar
 * to'qnashib, ketma-ket bajariladi ("oxirgi aktiv direktor" tekshiruvi ishonchli bo'ladi).
 */
async function lockStaff(session: ClientSession): Promise<StaffAccessRecord> {
  const access = await StaffAccess.findOneAndUpdate(
    { _id: STAFF_ACCESS_ID },
    { $inc: { revision: 1 } },
    { session, upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  ).lean()
  return access!
}

async function countActiveDirectors(session: ClientSession) {
  return User.countDocuments({ role: "director", isActive: true }).session(session)
}

async function logActivity(
  session: ClientSession,
  actor: Actor,
  target: Types.ObjectId,
  kind: StaffActivityKind,
  params: Record<string, string> = {}
) {
  await StaffActivity.create([{ kind, actorId: actor.user._id, targetId: target, params }], { session })
}

/** Huquq egasi bloklansa yoki IT rolidan chiqsa — topshirish avtomatik bekor bo'ladi. */
async function dropAccessIfIneligible(
  session: ClientSession,
  access: StaffAccessRecord,
  actor: Actor,
  target: UserView
) {
  if (!access.delegatedTo?.equals(target._id)) return
  if (target.isActive && DELEGATION_TARGET_ROLES.includes(target.role)) return
  await StaffAccess.updateOne(
    { _id: STAFF_ACCESS_ID },
    { $set: { delegatedTo: null, delegatedAt: null, delegatedById: null } },
    { session }
  )
  await logActivity(session, actor, target._id, "access_revoked", { auto: "true" })
}

// --- Ro'yxat ---

const STATUS_FILTERS: Record<string, Filter> = {
  blocked: { isActive: false },
  invited: { isActive: true, lastLoginAt: null },
  active: { isActive: true, lastLoginAt: { $ne: null } },
}

/** Xodimlar soni kichik — saralash ilovada (ism o'zbek alifbosi bo'yicha, bo'sh sana oxirida). */
export async function listUsers(query: UserListQuery): Promise<Paginated<UserView>> {
  const filter: Filter = {}
  if (query.role) filter.role = query.role
  if (query.isActive !== undefined) filter.isActive = query.isActive
  const and: Filter[] = []
  if (query.status) and.push(STATUS_FILTERS[query.status]!)
  if (query.search) {
    const regex = searchRegex(query.search)
    and.push({ $or: [{ fullName: regex }, { email: regex }, { phone: regex }] })
  }
  if (and.length) filter.$and = and

  const users = await User.find(filter).lean()
  const sortBy = query.sortBy ?? "fullName"
  const direction = (query.sortOrder ?? (sortBy === "fullName" ? "asc" : "desc")) === "asc" ? 1 : -1
  users.sort((a, b) => {
    if (sortBy === "fullName") return uzCollator.compare(a.fullName, b.fullName) * direction
    const va = a[sortBy]
    const vb = b[sortBy]
    if (va === vb) return 0
    if (va === null) return 1
    if (vb === null) return -1
    return (va.getTime() - vb.getTime()) * direction
  })

  const window = pageWindow(users.length, query.page, query.pageSize)
  return {
    items: users.slice(window.skip, window.skip + query.pageSize),
    total: users.length,
    page: window.page,
    pageSize: query.pageSize,
    totalPages: window.totalPages,
  }
}

export const getUser = (id: Types.ObjectId) => findUser(id)

/** Bloklashdan oldin: xodimga biriktirilgan aktiv markazlar va ochiq lidlar. */
export async function getAssignments(id: Types.ObjectId) {
  await findUser(id)
  const [centers, openLeads] = await Promise.all([
    Center.countDocuments({ managerId: id, status: "active" }),
    Lead.countDocuments({ managerId: id, stage: { $in: OPEN_LEAD_STAGES } }),
  ])
  return { centers, openLeads }
}

// --- Qo'shish, tahrirlash, bloklash ---

export async function createUser(actor: Actor, input: CreateUserInput): Promise<UserView> {
  guardDelegated(actor, null, input.role)
  try {
    return await withTransaction(async (session) => {
      await lockStaff(session)
      await assertEmailFree(input.email, null, session)
      const [created] = await User.create([{ ...input, isActive: true, lastLoginAt: null, passwordHash: null }], {
        session,
      })
      await logActivity(session, actor, created!._id, "created", { role: input.role })
      return findUser(created!._id, session)
    })
  } catch (error) {
    if (isDuplicateKey(error)) throw new AppError("conflict", undefined, { email: "duplicate" })
    throw error
  }
}

export async function updateUser(actor: Actor, id: Types.ObjectId, input: UpdateUserInput): Promise<UserView> {
  try {
    return await withTransaction(async (session) => {
      const access = await lockStaff(session)
      const record = await findUser(id, session)
      guardDelegated(actor, record, input.role)
      await assertEmailFree(input.email, id, session)

      const roleChanged = input.role !== undefined && input.role !== record.role
      // O'z rolini o'zgartirib, boshqaruvdan chiqib qolmaslik uchun.
      if (roleChanged && record._id.equals(actor.user._id)) throw new AppError("conflict", undefined, { role: "self" })
      if (roleChanged && record.role === "director" && record.isActive && (await countActiveDirectors(session)) <= 1) {
        throw new AppError("conflict", undefined, { role: "last_director" })
      }

      const changedFields = EDITABLE_FIELDS.filter((key) => input[key] !== undefined && input[key] !== record[key])
      if (changedFields.length === 0 && !roleChanged) return record

      const changes = Object.fromEntries(
        [...changedFields, ...(roleChanged ? (["role"] as const) : [])].map((key) => [key, input[key]])
      )
      const updated = await User.findByIdAndUpdate(
        id,
        { $set: changes },
        { session, returnDocument: "after", runValidators: true }
      ).lean()
      if (changedFields.length > 0) {
        await logActivity(session, actor, id, "updated", { fields: changedFields.join(",") })
      }
      if (roleChanged) {
        await logActivity(session, actor, id, "role_changed", { from: record.role, to: input.role! })
        await dropAccessIfIneligible(session, access, actor, updated!)
      }
      return updated!
    })
  } catch (error) {
    if (isDuplicateKey(error)) throw new AppError("conflict", undefined, { email: "duplicate" })
    throw error
  }
}

export async function blockUser(actor: Actor, id: Types.ObjectId, reason: string, now = new Date()) {
  return withTransaction(async (session) => {
    const access = await lockStaff(session)
    const record = await findUser(id, session)
    guardDelegated(actor, record)
    if (record._id.equals(actor.user._id)) throw new AppError("conflict", undefined, { isActive: "self" })
    if (!record.isActive) throw new AppError("conflict")
    if (record.role === "director" && (await countActiveDirectors(session)) <= 1) {
      throw new AppError("conflict", undefined, { isActive: "last_director" })
    }

    const updated = await User.findByIdAndUpdate(
      id,
      { $set: { isActive: false, blockedReason: reason, blockedAt: now } },
      { session, returnDocument: "after", runValidators: true }
    ).lean()
    // Bloklangan xodim darhol tizimdan chiqadi.
    await Session.deleteMany({ userId: id }, { session })
    await logActivity(session, actor, id, "blocked", { reason })
    await dropAccessIfIneligible(session, access, actor, updated!)
    return updated!
  })
}

export async function unblockUser(actor: Actor, id: Types.ObjectId) {
  return withTransaction(async (session) => {
    await lockStaff(session)
    const record = await findUser(id, session)
    guardDelegated(actor, record)
    if (record.isActive) throw new AppError("conflict")
    const updated = await User.findByIdAndUpdate(
      id,
      { $set: { isActive: true, blockedReason: null, blockedAt: null } },
      { session, returnDocument: "after" }
    ).lean()
    await logActivity(session, actor, id, "unblocked")
    return updated!
  })
}

// --- Huquq topshirish ---

async function toStaffAccessView(access: StaffAccessRecord | null) {
  const delegatedTo = access?.delegatedTo ?? null
  const delegatedById = delegatedTo ? (access?.delegatedById ?? null) : null
  const ids = [delegatedTo, delegatedById].filter((id) => id !== null)
  const users = ids.length ? await User.find({ _id: { $in: ids } }, { fullName: 1 }).lean() : []
  const nameOf = (id: Types.ObjectId | null) => (id ? (users.find((u) => u._id.equals(id))?.fullName ?? null) : null)
  return {
    delegatedTo,
    delegatedToName: nameOf(delegatedTo),
    delegatedAt: delegatedTo ? (access?.delegatedAt ?? null) : null,
    delegatedById,
    delegatedByName: nameOf(delegatedById),
    permissions: delegatedTo ? [...DELEGABLE_PERMISSIONS] : [],
  }
}

export async function getStaffAccess() {
  return toStaffAccessView(await StaffAccess.findById(STAFF_ACCESS_ID).lean())
}

/** Faqat aktiv IT xodimiga. Avval boshqasida bo'lsa — almashtiriladi (tarixga ikkalasi yoziladi). */
export async function grantStaffAccess(actor: Actor, userId: Types.ObjectId, now = new Date()) {
  const access = await withTransaction(async (session) => {
    const current = await lockStaff(session)
    const target = await User.findById(userId, null, { session }).lean()
    if (!target || !target.isActive || !DELEGATION_TARGET_ROLES.includes(target.role)) {
      throw new AppError("validation", undefined, { userId: "invalid" })
    }
    if (current.delegatedTo?.equals(target._id)) throw new AppError("conflict")
    if (current.delegatedTo) {
      await logActivity(session, actor, current.delegatedTo, "access_revoked", { replaced: "true" })
    }
    await logActivity(session, actor, target._id, "access_granted")
    return StaffAccess.findOneAndUpdate(
      { _id: STAFF_ACCESS_ID },
      { $set: { delegatedTo: target._id, delegatedAt: now, delegatedById: actor.user._id } },
      { session, returnDocument: "after" }
    ).lean()
  })
  return toStaffAccessView(access)
}

export async function revokeStaffAccess(actor: Actor) {
  const access = await withTransaction(async (session) => {
    const current = await lockStaff(session)
    if (!current.delegatedTo) throw new AppError("conflict")
    await logActivity(session, actor, current.delegatedTo, "access_revoked")
    return StaffAccess.findOneAndUpdate(
      { _id: STAFF_ACCESS_ID },
      { $set: { delegatedTo: null, delegatedAt: null, delegatedById: null } },
      { session, returnDocument: "after" }
    ).lean()
  })
  return toStaffAccessView(access)
}

// --- Tarix ---

export type StaffActivityView = StaffActivityRecord & { actorName: string; targetName: string }

/** So'nggi o'zgarishlar, eng yangisi birinchi. */
export async function listStaffActivity(limit: number): Promise<StaffActivityView[]> {
  const records = await StaffActivity.find().sort({ createdAt: -1, _id: -1 }).limit(limit).lean()
  const ids = [...new Set(records.flatMap((record) => [record.actorId.toHexString(), record.targetId.toHexString()]))]
  const users = ids.length ? await User.find({ _id: { $in: ids } }, { fullName: 1 }).lean() : []
  const names = new Map(users.map((user) => [user._id.toHexString(), user.fullName]))
  return records.map((record) => ({
    ...record,
    actorName: names.get(record.actorId.toHexString()) ?? "",
    targetName: names.get(record.targetId.toHexString()) ?? "",
  }))
}
