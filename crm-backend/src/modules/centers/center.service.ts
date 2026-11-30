/**
 * Markazlar — biznes mantiq (docs/API.md → "Markazlar"). Panelning demo rejimi bilan bir xil ishlaydi
 * (crm-sotuv-paneli/src/modules/centers/api/centers.mock.ts).
 *
 * Ko'rinish doirasi: `centers:view:all` — hammasi, `centers:view:own` — faqat `managerId = o'zi`.
 * Doiradan tashqaridagi markaz so'ralsa — 404 (403 emas): boshqa menejerning markazi borligi
 * ham bilinmasin. Markaz o'chirilmaydi — faqat noaktiv qilinadi (sabab bilan).
 */
import { Types, type ClientSession } from "mongoose"

import { withTransaction } from "../../db/transaction.ts"
import { AppError } from "../../http/errors.ts"
import { pageWindow, type Paginated } from "../../http/list-query.ts"
import { searchRegex, uzCollator } from "../../lib/text.ts"
import { ItTask } from "../infrastructure/it-task.model.ts"
import { Server } from "../infrastructure/server.model.ts"
import type { ServerStatus } from "../infrastructure/constants.ts"
import { User } from "../users/user.model.ts"
import { CenterActivity } from "./center-activity.model.ts"
import { Center, type CenterRecord } from "./center.model.ts"
import type { CenterListQuery, CreateCenterInput, UpdateCenterInput, UpdateTechnicalInput } from "./center.schemas.ts"
import { can, toCenterView, toCenterViews, type CenterView, type Viewer } from "./center.view.ts"
import type { CenterActivityCategory, CenterActivityKind, CenterStatus, CrmStatus } from "./constants.ts"
import { serviceStateCondition } from "./service-state.ts"

const DAY_MS = 24 * 60 * 60 * 1000
/** Yangi markaz uchun IT vazifasi muddati. */
const SETUP_TASK_DAYS = 3

type CenterFilter = Record<string, unknown>

// --- Ko'rinish doirasi ---

function scopeFilter(viewer: Viewer): CenterFilter {
  if (can(viewer, "centers:view:all")) return {}
  if (can(viewer, "centers:view:own")) return { managerId: viewer.user._id }
  throw new AppError("forbidden")
}

async function findVisible(viewer: Viewer, id: Types.ObjectId, session?: ClientSession) {
  const record = await Center.findOne({ _id: id, ...scopeFilter(viewer) }).session(session ?? null)
  if (!record) throw new AppError("not_found")
  return record
}

// --- O'qish ---

const SORT_PATHS = {
  name: "name",
  city: "city",
  connectedAt: "connectedAt",
  serviceEndDate: "service.endDate",
} as const

export async function listCenters(viewer: Viewer, query: CenterListQuery, now = new Date()): Promise<Paginated<CenterView>> {
  const canTechnical = can(viewer, "centers:technical:view")
  const canContact = can(viewer, "centers:contact:view")
  // Texnik filtrlar ham texnik ma'lumot — ruxsatsiz ishlatib bo'lmaydi.
  if ((query.crmStatus || query.serverId) && !canTechnical) throw new AppError("forbidden")

  const filter: CenterFilter = { ...scopeFilter(viewer) }
  if (query.status) filter.status = query.status
  if (query.city) filter.city = query.city
  if (query.serviceState) filter["service.endDate"] = serviceStateCondition(query.serviceState, now)
  if (query.crmStatus) filter["technical.crmStatus"] = query.crmStatus
  if (query.serverId) filter["technical.serverId"] = query.serverId
  if (query.search) {
    const pattern = searchRegex(query.search)
    const fields = ["name", "city"]
    if (canContact) fields.push("contact.fullName", "contact.phone")
    if (canTechnical) fields.push("technical.domain")
    filter.$or = fields.map((field) => ({ [field]: pattern }))
  }

  const sortBy = query.sortBy ?? "connectedAt"
  const order = query.sortOrder ?? (sortBy === "connectedAt" ? "desc" : "asc")
  const total = await Center.countDocuments(filter)
  const { page, totalPages, skip } = pageWindow(total, query.page, query.pageSize)

  let records: CenterRecord[]
  if (sortBy === "name" || sortBy === "city") {
    // Matn bo'yicha — o'zbek alifbosi tartibida (MongoDB'da "uz" saralash yo'q): kalitlar olinadi,
    // ilovada saralanadi, keyin faqat shu sahifadagi yozuvlar to'liq o'qiladi.
    const keys = await Center.find(filter, { [sortBy]: 1 }).sort({ _id: 1 }).lean()
    const direction = order === "asc" ? 1 : -1
    keys.sort((a, b) => uzCollator.compare(a[sortBy], b[sortBy]) * direction)
    const ids = keys.slice(skip, skip + query.pageSize).map((key) => key._id)
    const byId = new Map((await Center.find({ _id: { $in: ids } }).lean()).map((r) => [r._id.toHexString(), r]))
    records = ids.map((id) => byId.get(id.toHexString())).filter((r) => r !== undefined)
  } else {
    records = await Center.find(filter)
      .sort({ [SORT_PATHS[sortBy]]: order === "asc" ? 1 : -1, _id: 1 })
      .skip(skip)
      .limit(query.pageSize)
      .lean()
  }

  return { items: await toCenterViews(records, viewer, now), total, page, pageSize: query.pageSize, totalPages }
}

export async function getCenter(viewer: Viewer, id: Types.ObjectId): Promise<CenterView> {
  const record = await Center.findOne({ _id: id, ...scopeFilter(viewer) }).lean()
  if (!record) throw new AppError("not_found")
  return toCenterView(record, viewer)
}

export interface CenterStats {
  total: number
  active: number
  inactive: number
  expiringSoon: number
  expired: number
  crmDown?: number
}

export async function getCenterStats(viewer: Viewer, now = new Date()): Promise<CenterStats> {
  const scope = scopeFilter(viewer)
  const active: CenterFilter = { ...scope, status: "active" }
  const [total, activeCount, expiringSoon, expired, crmDown] = await Promise.all([
    Center.countDocuments(scope),
    Center.countDocuments(active),
    Center.countDocuments({ ...active, "service.endDate": serviceStateCondition("expiring", now) }),
    Center.countDocuments({ ...active, "service.endDate": serviceStateCondition("expired", now) }),
    can(viewer, "centers:technical:view")
      ? Center.countDocuments({ ...active, "technical.crmStatus": "offline" })
      : undefined,
  ])
  return {
    total,
    active: activeCount,
    inactive: total - activeCount,
    expiringSoon,
    expired,
    ...(crmDown !== undefined && { crmDown }),
  }
}

export async function getCenterFilterOptions(viewer: Viewer) {
  const cities = ((await Center.distinct("city", scopeFilter(viewer))) as string[]).sort(uzCollator.compare)
  if (!can(viewer, "centers:technical:view")) return { cities }
  const servers = await Server.find({}, { name: 1 }).sort({ _id: 1 }).lean()
  servers.sort((a, b) => uzCollator.compare(a.name, b.name))
  return { cities, servers: servers.map((server) => ({ _id: server._id.toHexString(), name: server.name })) }
}

export async function getCenterActivity(viewer: Viewer, id: Types.ObjectId) {
  const center = await Center.findOne({ _id: id, ...scopeFilter(viewer) }, { _id: 1 }).lean()
  if (!center) throw new AppError("not_found")
  const categories: CenterActivityCategory[] = can(viewer, "centers:technical:view") ? ["general", "technical"] : ["general"]
  const items = await CenterActivity.find({ centerId: center._id, category: { $in: categories } })
    .sort({ createdAt: -1, _id: 1 })
    .lean()
  const actors = await User.find({ _id: { $in: items.map((item) => item.actorId) } }, { fullName: 1 }).lean()
  const names = new Map(actors.map((actor) => [actor._id.toHexString(), actor.fullName]))
  return items.map((item) => ({
    _id: item._id.toHexString(),
    centerId: item.centerId.toHexString(),
    kind: item.kind,
    category: item.category,
    params: item.params,
    actorId: item.actorId.toHexString(),
    actorName: names.get(item.actorId.toHexString()) ?? "",
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }))
}

// --- Yozish ---

async function addActivity(
  session: ClientSession,
  centerId: Types.ObjectId,
  actorId: Types.ObjectId,
  kind: CenterActivityKind,
  category: CenterActivityCategory,
  params: Record<string, string> = {}
) {
  await CenterActivity.create([{ centerId, kind, category, params, actorId }], { session })
}

/**
 * Yangi markaz + "yaratildi" yozuvi + IT'ga sozlash vazifasi. Tranzaksiya ichida chaqiriladi
 * (sotuv moduli ham ishlatadi: lid "Sotildi" bo'lganda — `leadId` bilan).
 */
export async function insertCenter(
  session: ClientSession,
  input: CreateCenterInput,
  managerId: Types.ObjectId,
  leadId: Types.ObjectId | null = null,
  now = new Date()
) {
  const [center] = await Center.create(
    [
      {
        name: input.name,
        city: input.city,
        website: input.website ?? null,
        status: "active",
        statusReason: null,
        service: input.service,
        connectedAt: now,
        contact: input.contact,
        managerId,
        notes: input.notes ?? null,
        leadId,
        technical: { domain: null, serverId: null, crmVersion: null, crmStatus: "pending", responseTimeMs: null, lastCheckedAt: null },
      },
    ],
    { session }
  )
  await addActivity(session, center!._id, managerId, "created", "general")
  await ItTask.create(
    [
      {
        type: "setup",
        title: `${center!.name} uchun server va domenni sozlash`,
        centerId: center!._id,
        status: "todo",
        dueDate: new Date(now.getTime() + SETUP_TASK_DAYS * DAY_MS),
      },
    ],
    { session }
  )
  return center!
}

export async function createCenter(viewer: Viewer, input: CreateCenterInput): Promise<CenterView> {
  const center = await withTransaction((session) => insertCenter(session, input, viewer.user._id))
  return toCenterView(center.toObject(), viewer)
}

const sameTime = (a: Date, b: Date) => a.getTime() === b.getTime()

export async function updateCenter(viewer: Viewer, id: Types.ObjectId, input: UpdateCenterInput): Promise<CenterView> {
  const record = await withTransaction(async (session) => {
    const center = await findVisible(viewer, id, session)
    if (!center.managerId.equals(viewer.user._id)) throw new AppError("forbidden")

    const previousEnd = center.service.endDate
    if (input.name !== undefined) center.name = input.name
    if (input.city !== undefined) center.city = input.city
    if (input.website !== undefined) center.website = input.website
    if (input.notes !== undefined) center.notes = input.notes
    if (input.contact !== undefined) center.contact = { ...input.contact, email: input.contact.email ?? null }
    if (input.service !== undefined) center.service = input.service
    const changed = center.isModified()
    await center.save({ session })

    if (!sameTime(center.service.endDate, previousEnd)) {
      await addActivity(session, center._id, viewer.user._id, "service_extended", "general", {
        endDate: center.service.endDate.toISOString(),
      })
    } else if (changed) {
      await addActivity(session, center._id, viewer.user._id, "info_updated", "general")
    }
    return center
  })
  return toCenterView(record.toObject(), viewer)
}

export async function updateCenterService(
  viewer: Viewer,
  id: Types.ObjectId,
  service: { startDate: Date; endDate: Date }
): Promise<CenterView> {
  const record = await withTransaction(async (session) => {
    const center = await findVisible(viewer, id, session)
    // Direktor — istalgan markaz; sotuv menejeri — faqat o'ziga biriktirilgani.
    if (!can(viewer, "centers:service:manage") && !center.managerId.equals(viewer.user._id)) {
      throw new AppError("forbidden")
    }
    const previousEnd = center.service.endDate
    center.service = service
    await center.save({ session })
    if (!sameTime(service.endDate, previousEnd)) {
      await addActivity(session, center._id, viewer.user._id, "service_extended", "general", {
        endDate: service.endDate.toISOString(),
      })
    }
    return center
  })
  return toCenterView(record.toObject(), viewer)
}

/** Server holatidan CRM'ning dastlabki holati (keyin monitoring yangilaydi). */
function crmStatusForServer(status: ServerStatus): CrmStatus {
  if (status === "warning") return "degraded"
  return status
}

export async function updateCenterTechnical(
  viewer: Viewer,
  id: Types.ObjectId,
  input: UpdateTechnicalInput,
  now = new Date()
): Promise<CenterView> {
  const record = await withTransaction(async (session) => {
    const center = await findVisible(viewer, id, session)
    const technical = center.technical

    const currentServer = technical.serverId
    const serverChanged =
      input.serverId !== undefined &&
      !(input.serverId === null ? currentServer === null : currentServer?.equals(input.serverId))
    if (serverChanged) {
      const server = input.serverId ? await Server.findById(input.serverId, { name: 1, status: 1 }).session(session).lean() : null
      if (input.serverId && !server) throw new AppError("validation", undefined, { serverId: "invalid" })
      technical.serverId = server?._id ?? null
      if (server) {
        // Serverga joylanmagan markaz uchun — server holati; keyin aniq holatni monitoring yozadi.
        if (technical.crmStatus === "pending") {
          technical.crmStatus = crmStatusForServer(server.status)
          technical.lastCheckedAt = now
          technical.statusChangedAt = now
        }
        await addActivity(session, center._id, viewer.user._id, "server_changed", "technical", { server: server.name })
      }
    }
    if (input.domain !== undefined) technical.domain = input.domain
    if (input.crmVersion !== undefined && input.crmVersion !== technical.crmVersion) {
      technical.crmVersion = input.crmVersion
      if (input.crmVersion) {
        await addActivity(session, center._id, viewer.user._id, "technical_updated", "technical", {
          version: input.crmVersion,
        })
      }
    }
    await center.save({ session })
    return center
  })
  return toCenterView(record.toObject(), viewer)
}

/** Noaktiv qilish sababi kamida shuncha belgi. */
const MIN_REASON_LENGTH = 3

export async function setCenterStatus(
  viewer: Viewer,
  id: Types.ObjectId,
  status: CenterStatus,
  reason: string | null | undefined
): Promise<CenterView> {
  const trimmed = reason?.trim() ?? ""
  if (status === "inactive" && trimmed.length < MIN_REASON_LENGTH) {
    throw new AppError("validation", undefined, { reason: "required" })
  }
  const record = await withTransaction(async (session) => {
    const center = await findVisible(viewer, id, session)
    if (center.status !== status) {
      center.status = status
      center.statusReason = status === "inactive" ? trimmed : null
      await center.save({ session })
      await addActivity(session, center._id, viewer.user._id, "status_changed", "general", {
        status,
        ...(status === "inactive" && { reason: trimmed }),
      })
    }
    return center
  })
  return toCenterView(record.toObject(), viewer)
}
