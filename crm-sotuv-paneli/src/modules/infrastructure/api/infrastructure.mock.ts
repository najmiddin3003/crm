import { AppError } from "@/services/core/errors"
import type { ID } from "@/services/core/types"
import { requireAny, withRequest } from "@/services/mock/context"
import { findCenterName, saveDb, type DomainRecord, type MockDatabase, type ServerRecord } from "@/services/mock/db"
import { createRandom, hashString } from "@/services/mock/random"
import { clone, DAY_MS, matchesSearch, newObjectId, nowIso, paginate, sortItems } from "@/services/mock/utils"
import { getZonedParts } from "@/shared/lib/datetime"

import { getDomainHealth, getSslStatus } from "../lib/expiry"
import type {
  Domain,
  ItTask,
  MetricPoint,
  MetricRange,
  Server,
  ServerInput,
  ServerStatus,
  TaskStatus,
} from "../types"
import type { InfrastructureService } from "./infrastructure.service"

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/

function toServer(db: MockDatabase, record: ServerRecord): Server {
  return clone({
    ...record,
    centerCount: db.centers.filter((c) => c.technical.serverId === record._id).length,
  })
}

function toDomain(db: MockDatabase, record: DomainRecord): Domain {
  return clone({
    ...record,
    centerName: findCenterName(db, record.centerId),
    ssl: { ...record.ssl, status: getSslStatus(record.ssl.expiresAt) },
  })
}

function toTask(db: MockDatabase, record: Omit<ItTask, "centerName">): ItTask {
  return { ...record, centerName: findCenterName(db, record.centerId) }
}

function findServer(db: MockDatabase, id: ID): ServerRecord {
  const server = db.servers.find((s) => s._id === id)
  if (!server) throw new AppError("not_found")
  return server
}

function validateServerInput(db: MockDatabase, input: Partial<ServerInput>, partial: boolean, selfId?: ID) {
  const errors: Record<string, string> = {}
  const check = (path: string, ok: boolean, code = "required") => {
    if (!ok) errors[path] = code
  }
  if (!partial || input.name !== undefined) check("name", !!input.name?.trim())
  if (!partial || input.provider !== undefined) check("provider", !!input.provider?.trim())
  if (!partial || input.location !== undefined) check("location", !!input.location?.trim())
  if (!partial || input.os !== undefined) check("os", !!input.os?.trim())
  if (!partial || input.ipAddress !== undefined) check("ipAddress", IPV4.test(input.ipAddress?.trim() ?? ""), "invalid")
  if (!partial || input.specs !== undefined) {
    const specs = input.specs
    check("specs", !!specs && specs.cpuCores > 0 && specs.ramGb > 0 && specs.diskGb > 0, "invalid")
  }
  if (Object.keys(errors).length > 0) throw new AppError("validation", undefined, errors)

  const name = input.name?.trim().toLowerCase()
  if (name && db.servers.some((s) => s._id !== selfId && s.name.toLowerCase() === name)) {
    throw new AppError("conflict", undefined, { name: "duplicate" })
  }
}

// --- Monitoring metrikalari (demo) ---

const RANGE_CONFIG: Record<MetricRange, { points: number; stepMs: number }> = {
  "1h": { points: 60, stepMs: 60_000 },
  "24h": { points: 96, stepMs: 15 * 60_000 },
  "7d": { points: 168, stepMs: 60 * 60_000 },
}

const clamp = (value: number) => Math.round(Math.min(100, Math.max(0, value)) * 10) / 10

/**
 * Deterministik demo metrikalar: kunduzi yuklama yuqoriroq, kechasi pastroq.
 * Bir xil vaqt nuqtasi uchun har safar bir xil qiymat chiqadi.
 */
function generateMetrics(server: ServerRecord, range: MetricRange): MetricPoint[] {
  const { points, stepMs } = RANGE_CONFIG[range]
  const end = Math.floor(Date.now() / stepMs) * stepMs
  const seed = hashString(server._id)
  // Ishlamayotgan server: oxirgi 2–19 soat davomida metrikalar nolga tushgan.
  const downSince = server.status === "offline" ? end - ((seed % 18) + 2) * 60 * 60_000 : null
  // Ishlamayotgan server uchun asosiy daraja — tushishidan oldingi odatiy yuklama.
  const base = server.status === "offline" ? { cpu: 45, ram: 58, disk: server.usage.disk } : server.usage

  return Array.from({ length: points }, (_, i) => {
    const time = end - (points - 1 - i) * stepMs
    const rng = createRandom(seed ^ Math.floor(time / stepMs))
    const hour = getZonedParts(time).hour
    const daily = Math.sin(((hour - 9) / 24) * Math.PI * 2) * 12 // 15:00 atrofida eng yuqori
    const isDown = downSince !== null && time >= downSince
    const cpu = isDown ? 0 : clamp(base.cpu + daily + rng.float(-8, 8))
    const ram = isDown ? 0 : clamp(base.ram + daily * 0.4 + rng.float(-4, 4))
    const disk = clamp(base.disk - ((end - time) / (7 * DAY_MS)) * 1.5)
    return { timestamp: new Date(time).toISOString(), cpu, ram, disk }
  })
}

const TASK_STATUS_ORDER: Record<TaskStatus, number> = { in_progress: 0, todo: 1, done: 2 }

export const infrastructureMockService: InfrastructureService = {
  getOverview() {
    return withRequest((db, user) => {
      requireAny(user, "infrastructure:view")
      const servers: Record<ServerStatus, number> = { online: 0, warning: 0, offline: 0, maintenance: 0 }
      for (const server of db.servers) servers[server.status]++

      const running = db.servers.filter((s) => s.status !== "offline")
      const avg = (key: "cpu" | "ram" | "disk") =>
        running.length ? clamp(running.reduce((sum, s) => sum + s.usage[key], 0) / running.length) : 0

      const now = new Date()
      return {
        servers,
        averageUsage: { cpu: avg("cpu"), ram: avg("ram"), disk: avg("disk") },
        domainsExpiringSoon: db.domains.filter((d) => {
          const health = getDomainHealth(d, now)
          return health === "expiring" || health === "expired"
        }).length,
        sslExpiringSoon: db.domains.filter((d) => getSslStatus(d.ssl.expiresAt, now) !== "valid").length,
        dnsErrors: db.domains.filter((d) => d.dnsStatus === "error").length,
        openTasks: db.tasks.filter((t) => t.status !== "done").length,
      }
    })
  },

  listServers(params = {}) {
    return withRequest((db, user) => {
      requireAny(user, "infrastructure:view")
      let rows = db.servers.map((record) => toServer(db, record))
      if (params.status) rows = rows.filter((s) => s.status === params.status)
      if (params.provider) rows = rows.filter((s) => s.provider === params.provider)
      rows = rows.filter((s) => matchesSearch(params.search, s.name, s.ipAddress, s.provider, s.location))

      const sortBy = params.sortBy ?? "name"
      rows = sortItems(
        rows,
        (s) => (sortBy === "cpu" ? s.usage.cpu : sortBy === "ram" ? s.usage.ram : s[sortBy]),
        params.sortOrder ?? "asc"
      )
      return paginate(rows, params)
    })
  },

  getServer(id) {
    return withRequest((db, user) => {
      requireAny(user, "infrastructure:view")
      return toServer(db, findServer(db, id))
    })
  },

  createServer(input) {
    return withRequest((db, user) => {
      requireAny(user, "infrastructure:manage")
      validateServerInput(db, input, false)
      const at = nowIso()
      const record: ServerRecord = {
        _id: newObjectId(),
        name: input.name.trim(),
        provider: input.provider.trim(),
        location: input.location.trim(),
        ipAddress: input.ipAddress.trim(),
        os: input.os.trim(),
        specs: { ...input.specs },
        status: "online",
        usage: { cpu: 0, ram: 0, disk: 0 },
        uptimeSeconds: 0,
        lastCheckedAt: at,
        notes: input.notes?.trim() || null,
        createdAt: at,
        updatedAt: at,
      }
      db.servers.push(record)
      saveDb()
      return toServer(db, record)
    })
  },

  updateServer(id, input) {
    return withRequest((db, user) => {
      requireAny(user, "infrastructure:manage")
      const record = findServer(db, id)
      validateServerInput(db, input, true, id)
      if (input.name !== undefined) record.name = input.name.trim()
      if (input.provider !== undefined) record.provider = input.provider.trim()
      if (input.location !== undefined) record.location = input.location.trim()
      if (input.ipAddress !== undefined) record.ipAddress = input.ipAddress.trim()
      if (input.os !== undefined) record.os = input.os.trim()
      if (input.specs !== undefined) record.specs = { ...input.specs }
      if (input.notes !== undefined) record.notes = input.notes?.trim() || null
      record.updatedAt = nowIso()
      saveDb()
      return toServer(db, record)
    })
  },

  getServerMetrics(id, range) {
    return withRequest((db, user) => {
      requireAny(user, "infrastructure:view")
      return generateMetrics(findServer(db, id), range)
    })
  },

  listDomains(params = {}) {
    return withRequest((db, user) => {
      requireAny(user, "infrastructure:view")
      const now = Date.now()
      let rows = db.domains.map((record) => toDomain(db, record))
      if (params.dnsStatus) rows = rows.filter((d) => d.dnsStatus === params.dnsStatus)
      if (params.sslStatus) rows = rows.filter((d) => d.ssl.status === params.sslStatus)
      if (params.expiringWithinDays !== undefined) {
        const limit = now + params.expiringWithinDays * DAY_MS
        rows = rows.filter((d) => Date.parse(d.expiresAt) <= limit || Date.parse(d.ssl.expiresAt) <= limit)
      }
      rows = rows.filter((d) => matchesSearch(params.search, d.name, d.centerName, d.registrar))

      const sortBy = params.sortBy ?? "expiresAt"
      rows = sortItems(rows, (d) => (sortBy === "sslExpiresAt" ? d.ssl.expiresAt : d[sortBy]), params.sortOrder ?? "asc")
      return paginate(rows, params)
    })
  },

  updateDomain(id, input) {
    return withRequest((db, user) => {
      requireAny(user, "infrastructure:manage")
      const record = db.domains.find((d) => d._id === id)
      if (!record) throw new AppError("not_found")
      if (input.expiresAt !== undefined && Number.isNaN(Date.parse(input.expiresAt))) {
        throw new AppError("validation", undefined, { expiresAt: "invalid" })
      }
      if (input.autoRenew !== undefined) record.autoRenew = input.autoRenew
      if (input.registrar !== undefined) record.registrar = input.registrar.trim()
      if (input.expiresAt !== undefined) record.expiresAt = input.expiresAt
      record.updatedAt = nowIso()
      saveDb()
      return toDomain(db, record)
    })
  },

  listTasks(params = {}) {
    return withRequest((db, user) => {
      requireAny(user, "infrastructure:view")
      let rows = db.tasks.map((record) => toTask(db, record))
      if (params.status) rows = rows.filter((t) => t.status === params.status)
      if (params.type) rows = rows.filter((t) => t.type === params.type)
      rows = rows.filter((t) => matchesSearch(params.search, t.title, t.centerName))

      if (params.sortBy) {
        rows = sortItems(rows, (t) => t[params.sortBy!], params.sortOrder ?? "asc")
      } else {
        // Standart: avval jarayondagilar, keyin bajarilishi kerak, oxirida bajarilganlar; ichida — muddat bo‘yicha.
        rows = [...rows].sort(
          (a, b) =>
            TASK_STATUS_ORDER[a.status] - TASK_STATUS_ORDER[b.status] ||
            (a.dueDate ?? "").localeCompare(b.dueDate ?? "")
        )
      }
      return paginate(rows, params)
    })
  },

  setTaskStatus(id, status) {
    return withRequest((db, user) => {
      requireAny(user, "infrastructure:manage")
      const record = db.tasks.find((t) => t._id === id)
      if (!record) throw new AppError("not_found")
      record.status = status
      record.updatedAt = nowIso()
      saveDb()
      return toTask(db, record)
    })
  },
}
