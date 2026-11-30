/**
 * IT moduli — serverlar, domen va SSL, IT vazifalari, umumiy ko'rinish (docs/API.md → "Infratuzilma").
 * Panelning demo rejimi bilan bir xil ishlaydi (crm-sotuv-paneli/src/modules/infrastructure/api/
 * infrastructure.mock.ts). Ruxsat yo'llarda tekshiriladi: o'qish — `infrastructure:view`,
 * o'zgartirish — `infrastructure:manage` (faqat IT xodimi).
 *
 * Hisoblanadigan qiymatlar saqlanmaydi: serverdagi markazlar soni, SSL holati, markaz nomlari.
 */
import { Types } from "mongoose"

import { AppError } from "../../http/errors.ts"
import { pageWindow, type Paginated, type SortOrder } from "../../http/list-query.ts"
import { searchRegex, uzCollator } from "../../lib/text.ts"
import { Center } from "../centers/center.model.ts"
import type { ServerStatus, TaskStatus } from "./constants.ts"
import { Domain, type DomainRecord } from "./domain.model.ts"
import { DOMAIN_EXPIRING_DAYS, getSslStatus, SSL_EXPIRING_DAYS, type SslStatus } from "./expiry.ts"
import type {
  DomainListQuery,
  DomainUpdateInput,
  MetricRange,
  ServerInput,
  ServerListQuery,
  ServerUpdateInput,
  TaskListQuery,
} from "./infrastructure.schemas.ts"
import { ItTask, type ItTaskRecord } from "./it-task.model.ts"
import { aggregateMetrics, clampPercent, generateMetrics, type MetricPoint } from "./metrics.ts"
import { Server, type ServerRecord } from "./server.model.ts"

const DAY_MS = 24 * 60 * 60 * 1000

type Filter = Record<string, unknown>

export type ServerView = ServerRecord & { centerCount: number }
export type DomainView = Omit<DomainRecord, "ssl"> & {
  centerName: string | null
  ssl: DomainRecord["ssl"] & { status: SslStatus }
}
export type TaskView = ItTaskRecord & { centerName: string | null }

/** Markaz nomlari bitta so'rovda (ro'yxatdagi hamma yozuv uchun). */
async function centerNames(ids: (Types.ObjectId | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((id) => id !== null).map((id) => id.toHexString()))]
  if (unique.length === 0) return new Map()
  const centers = await Center.find({ _id: { $in: unique } }, { name: 1 }).lean()
  return new Map(centers.map((center) => [center._id.toHexString(), center.name]))
}

const nameOf = (names: Map<string, string>, id: Types.ObjectId | null) => (id ? (names.get(id.toHexString()) ?? null) : null)

/** Nomi qidiruvga mos markazlar — domen va vazifalarni markaz nomi bo'yicha qidirish uchun. */
async function centerIdsMatching(regex: RegExp): Promise<Types.ObjectId[]> {
  const centers = await Center.find({ name: regex }, { _id: 1 }).lean()
  return centers.map((center) => center._id)
}

/** Ilovadagi saralash — panelning demo rejimidagidek: sonlar — son bo'yicha, matn — o'zbek alifbosi. */
function sortBy<T>(items: T[], key: (item: T) => string | number, order: SortOrder): T[] {
  const direction = order === "asc" ? 1 : -1
  return [...items].sort((a, b) => {
    const va = key(a)
    const vb = key(b)
    if (typeof va === "number" && typeof vb === "number") return (va - vb) * direction
    return uzCollator.compare(String(va), String(vb)) * direction
  })
}

function page<T>(items: T[], query: { page: number; pageSize: number }): Paginated<T> {
  const window = pageWindow(items.length, query.page, query.pageSize)
  return {
    items: items.slice(window.skip, window.skip + query.pageSize),
    total: items.length,
    page: window.page,
    pageSize: query.pageSize,
    totalPages: window.totalPages,
  }
}

// --- Umumiy ko'rinish ---

export async function getOverview(now = new Date()) {
  const servers: Record<ServerStatus, number> = { online: 0, warning: 0, offline: 0, maintenance: 0 }
  const usage = { cpu: 0, ram: 0, disk: 0 }
  let running = 0
  for (const server of await Server.find({}, { status: 1, usage: 1 }).lean()) {
    servers[server.status]++
    if (server.status === "offline") continue
    running++
    usage.cpu += server.usage.cpu
    usage.ram += server.usage.ram
    usage.disk += server.usage.disk
  }
  const average = (sum: number) => (running ? clampPercent(sum / running) : 0)

  const domainLimit = new Date(now.getTime() + DOMAIN_EXPIRING_DAYS * DAY_MS)
  const sslLimit = new Date(now.getTime() + SSL_EXPIRING_DAYS * DAY_MS)
  const [domainsExpiringSoon, sslExpiringSoon, dnsErrors, openTasks] = await Promise.all([
    // getDomainHealth: muddati o'tgan — har doim; tugayapti — DNS xatosi bo'lmasa (aks holda "dns_error").
    Domain.countDocuments({
      $or: [{ expiresAt: { $lt: now } }, { expiresAt: { $lte: domainLimit }, dnsStatus: { $ne: "error" } }],
    }),
    Domain.countDocuments({ "ssl.expiresAt": { $lte: sslLimit } }),
    Domain.countDocuments({ dnsStatus: "error" }),
    ItTask.countDocuments({ status: { $ne: "done" } }),
  ])

  return {
    servers,
    averageUsage: { cpu: average(usage.cpu), ram: average(usage.ram), disk: average(usage.disk) },
    domainsExpiringSoon,
    sslExpiringSoon,
    dnsErrors,
    openTasks,
  }
}

// --- Serverlar ---

async function centerCounts(serverIds?: Types.ObjectId[]): Promise<Map<string, number>> {
  const match = serverIds ? { "technical.serverId": { $in: serverIds } } : { "technical.serverId": { $ne: null } }
  const rows = await Center.aggregate<{ _id: Types.ObjectId; count: number }>([
    { $match: match },
    { $group: { _id: "$technical.serverId", count: { $sum: 1 } } },
  ])
  return new Map(rows.map((row) => [row._id.toHexString(), row.count]))
}

async function toServerView(record: ServerRecord): Promise<ServerView> {
  const counts = await centerCounts([record._id])
  return { ...record, centerCount: counts.get(record._id.toHexString()) ?? 0 }
}

async function findServer(id: Types.ObjectId): Promise<ServerRecord> {
  const record = await Server.findById(id).lean()
  if (!record) throw new AppError("not_found")
  return record
}

/**
 * Serverlar soni kichik (o'nlab) — filtr bazada, markazlar soni va saralash ilovada
 * (`centerCount` saqlanmaydi, server nomlari o'zbek alifbosi bo'yicha).
 */
export async function listServers(query: ServerListQuery): Promise<Paginated<ServerView>> {
  const filter: Filter = {}
  if (query.status) filter.status = query.status
  if (query.provider) filter.provider = query.provider
  if (query.search) {
    const regex = searchRegex(query.search)
    filter.$or = [{ name: regex }, { ipAddress: regex }, { provider: regex }, { location: regex }]
  }
  const [records, counts] = await Promise.all([Server.find(filter).sort({ _id: 1 }).lean(), centerCounts()])
  const rows = records.map((record) => ({ ...record, centerCount: counts.get(record._id.toHexString()) ?? 0 }))

  const field = query.sortBy ?? "name"
  const key = (server: ServerView): string | number =>
    field === "cpu" ? server.usage.cpu : field === "ram" ? server.usage.ram : server[field]
  return page(sortBy(rows, key, query.sortOrder ?? "asc"), query)
}

export async function getServer(id: Types.ObjectId): Promise<ServerView> {
  return toServerView(await findServer(id))
}

async function assertUniqueName(name: string | undefined, selfId?: Types.ObjectId) {
  if (!name) return
  const filter: Filter = { name }
  if (selfId) filter._id = { $ne: selfId }
  if (await Server.exists(filter)) throw new AppError("conflict", undefined, { name: "duplicate" })
}

/** Bir vaqtda ikki so'rov bir xil nom bilan kelsa — unikal indeks ushlaydi. */
function rethrowDuplicate(error: unknown): never {
  if ((error as { code?: unknown }).code === 11000) throw new AppError("conflict", undefined, { name: "duplicate" })
  throw error
}

/**
 * Yangi server. Holati va yuklamasini monitoring yozadi; hozircha panel demo rejimidagidek
 * `online`, yuklama 0.
 */
export async function createServer(input: ServerInput, now = new Date()): Promise<ServerView> {
  await assertUniqueName(input.name)
  const created = await Server.create({
    ...input,
    notes: input.notes ?? null,
    status: "online",
    usage: { cpu: 0, ram: 0, disk: 0 },
    uptimeSeconds: 0,
    lastCheckedAt: now,
  }).catch(rethrowDuplicate)
  return { ...created.toObject(), centerCount: 0 }
}

export async function updateServer(id: Types.ObjectId, input: ServerUpdateInput): Promise<ServerView> {
  await findServer(id)
  await assertUniqueName(input.name, id)
  const changes = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined))
  const updated = await Server.findByIdAndUpdate(id, { $set: changes }, { returnDocument: "after", runValidators: true })
    .lean()
    .catch(rethrowDuplicate)
  if (!updated) throw new AppError("not_found")
  return toServerView(updated)
}

export async function getServerMetrics(id: Types.ObjectId, range: MetricRange): Promise<MetricPoint[]> {
  const server = await Server.findById(id).select("+agentKeyHash").lean()
  if (!server) throw new AppError("not_found")
  return server.agentKeyHash ? aggregateMetrics(server._id, range) : generateMetrics(server, range)
}

// --- Domenlar ---

const DOMAIN_SORT_PATHS = { name: "name", expiresAt: "expiresAt", sslExpiresAt: "ssl.expiresAt" } as const

/** `getSslStatus` ning baza sharti (`ssl.expiresAt` uchun). */
function sslStatusCondition(status: SslStatus, now: Date): Filter {
  const limit = new Date(now.getTime() + SSL_EXPIRING_DAYS * DAY_MS)
  if (status === "expired") return { $lt: now }
  if (status === "expiring") return { $gte: now, $lte: limit }
  return { $gt: limit }
}

async function toDomainViews(records: DomainRecord[], now: Date): Promise<DomainView[]> {
  const names = await centerNames(records.map((record) => record.centerId))
  return records.map((record) => ({
    ...record,
    centerName: nameOf(names, record.centerId),
    ssl: { ...record.ssl, status: getSslStatus(record.ssl.expiresAt, now) },
  }))
}

export async function listDomains(query: DomainListQuery, now = new Date()): Promise<Paginated<DomainView>> {
  const filter: Filter = {}
  if (query.dnsStatus) filter.dnsStatus = query.dnsStatus
  if (query.sslStatus) filter["ssl.expiresAt"] = sslStatusCondition(query.sslStatus, now)
  const and: Filter[] = []
  if (query.expiringWithinDays !== undefined) {
    // Domen YOKI SSL muddati shu kunlar ichida tugaydi (o'tib ketganlari ham).
    const limit = new Date(now.getTime() + query.expiringWithinDays * DAY_MS)
    and.push({ $or: [{ expiresAt: { $lte: limit } }, { "ssl.expiresAt": { $lte: limit } }] })
  }
  if (query.search) {
    const regex = searchRegex(query.search)
    and.push({ $or: [{ name: regex }, { registrar: regex }, { centerId: { $in: await centerIdsMatching(regex) } }] })
  }
  if (and.length) filter.$and = and

  const total = await Domain.countDocuments(filter)
  const window = pageWindow(total, query.page, query.pageSize)
  const direction = query.sortOrder === "desc" ? -1 : 1
  const records = await Domain.find(filter)
    .sort({ [DOMAIN_SORT_PATHS[query.sortBy ?? "expiresAt"]]: direction, _id: 1 })
    .skip(window.skip)
    .limit(query.pageSize)
    .lean()

  return {
    items: await toDomainViews(records, now),
    total,
    page: window.page,
    pageSize: query.pageSize,
    totalPages: window.totalPages,
  }
}

export async function updateDomain(id: Types.ObjectId, input: DomainUpdateInput, now = new Date()): Promise<DomainView> {
  const changes = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined))
  const updated = await Domain.findByIdAndUpdate(id, { $set: changes }, { returnDocument: "after", runValidators: true }).lean()
  if (!updated) throw new AppError("not_found")
  const [view] = await toDomainViews([updated], now)
  return view!
}

// --- IT vazifalari ---

const TASK_STATUS_ORDER: Record<TaskStatus, number> = { in_progress: 0, todo: 1, done: 2 }

async function toTaskViews(records: ItTaskRecord[]): Promise<TaskView[]> {
  const names = await centerNames(records.map((record) => record.centerId))
  return records.map((record) => ({ ...record, centerName: nameOf(names, record.centerId) }))
}

/**
 * Standart tartib: avval jarayondagilar, keyin bajarilishi kerak, oxirida bajarilganlar;
 * ichida — muddat bo'yicha (muddatsizlari birinchi). `sortBy` berilsa — muddatsizlari oxirida.
 */
export async function listTasks(query: TaskListQuery): Promise<Paginated<TaskView>> {
  const filter: Filter = {}
  if (query.status) filter.status = query.status
  if (query.type) filter.type = query.type
  if (query.search) {
    const regex = searchRegex(query.search)
    filter.$or = [{ title: regex }, { centerId: { $in: await centerIdsMatching(regex) } }]
  }

  const total = await ItTask.countDocuments(filter)
  const window = pageWindow(total, query.page, query.pageSize)
  const sort: Record<string, 1 | -1> = query.sortBy
    ? { missing: 1, [query.sortBy]: query.sortOrder === "desc" ? -1 : 1, _id: 1 }
    : { statusOrder: 1, dueDate: 1, _id: 1 }
  const records = await ItTask.aggregate<ItTaskRecord>([
    { $match: filter },
    {
      $addFields: {
        statusOrder: {
          $switch: {
            branches: Object.entries(TASK_STATUS_ORDER).map(([status, order]) => ({
              case: { $eq: ["$status", status] },
              then: order,
            })),
            default: 9,
          },
        },
        missing: { $cond: [{ $eq: [{ $ifNull: [`$${query.sortBy ?? "dueDate"}`, null] }, null] }, 1, 0] },
      },
    },
    { $sort: sort },
    { $skip: window.skip },
    { $limit: query.pageSize },
    { $project: { statusOrder: 0, missing: 0 } },
  ])

  return {
    items: await toTaskViews(records),
    total,
    page: window.page,
    pageSize: query.pageSize,
    totalPages: window.totalPages,
  }
}

export async function setTaskStatus(id: Types.ObjectId, status: TaskStatus): Promise<TaskView> {
  const updated = await ItTask.findByIdAndUpdate(id, { $set: { status } }, { returnDocument: "after" }).lean()
  if (!updated) throw new AppError("not_found")
  const [view] = await toTaskViews([updated])
  return view!
}
