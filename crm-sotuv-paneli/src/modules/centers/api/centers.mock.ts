import { getDomainHealth, getSslStatus } from "@/modules/infrastructure/lib/expiry"
import { AppError } from "@/services/core/errors"
import type { ID } from "@/services/core/types"
import { can, requireAny, withRequest } from "@/services/mock/context"
import {
  findUserName,
  saveDb,
  type CenterRecord,
  type MockDatabase,
  type ServerRecord,
  type UserRecord,
} from "@/services/mock/db"
import { clone, matchesSearch, newObjectId, nowIso, paginate, sortItems } from "@/services/mock/utils"

import { getServiceState } from "../lib/service-state"
import type {
  Center,
  CenterActivity,
  CenterActivityKind,
  CenterStatus,
  CreateCenterInput,
  CrmStatus,
  UpdateCenterInput,
} from "../types"
import type { CentersService } from "./centers.service"

// --- Ruxsat va ko‘rinish ---

/** Foydalanuvchi bu markazni ko‘ra oladimi (scope: hammasi yoki faqat o‘ziniki). */
function canSeeCenter(user: UserRecord, record: CenterRecord): boolean {
  if (can(user, "centers:view:all")) return true
  if (can(user, "centers:view:own")) return record.managerId === user._id
  return false
}

/**
 * Ko‘rinmaydigan markaz uchun 403 emas, 404 qaytariladi —
 * boshqa menejerning markazi borligi ham oshkor bo‘lmasligi uchun (IDOR/BOLA himoyasi).
 */
function findVisibleRecord(db: MockDatabase, user: UserRecord, id: ID): CenterRecord {
  const record = db.centers.find((center) => center._id === id)
  if (!record || !canSeeCenter(user, record)) throw new AppError("not_found")
  return record
}

/** Bazadagi yozuvni ruxsatga qarab API javobiga aylantiradi ("populate" + maydon filtri). */
export function toCenter(db: MockDatabase, user: UserRecord, record: CenterRecord): Center {
  const center: Center = {
    _id: record._id,
    name: record.name,
    city: record.city,
    website: record.website,
    status: record.status,
    statusReason: record.statusReason,
    service: { ...record.service },
    connectedAt: record.connectedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  }

  if (can(user, "centers:contact:view")) {
    center.contact = { ...record.contact }
  }

  if (can(user, "centers:business:view")) {
    center.business = {
      managerId: record.managerId,
      managerName: findUserName(db, record.managerId),
      notes: record.notes,
      leadId: record.leadId,
    }
  }

  if (can(user, "centers:technical:view")) {
    const server = db.servers.find((s) => s._id === record.technical.serverId)
    const domain = db.domains.find((d) => d.centerId === record._id)
    center.technical = {
      domain: record.technical.domain,
      domainStatus: domain ? getDomainHealth(domain) : null,
      sslStatus: domain ? getSslStatus(domain.ssl.expiresAt) : null,
      sslExpiresAt: domain?.ssl.expiresAt ?? null,
      serverId: server?._id ?? null,
      serverName: server?.name ?? null,
      serverIp: server?.ipAddress ?? null,
      crmVersion: record.technical.crmVersion,
      crmStatus: record.technical.crmStatus,
      responseTimeMs: record.technical.responseTimeMs,
      lastCheckedAt: record.technical.lastCheckedAt,
    }
  }

  return clone(center)
}

// --- Yozish yordamchilari (sotuv moduli ham ishlatadi) ---

export function addCenterActivity(
  db: MockDatabase,
  centerId: ID,
  actorId: ID,
  kind: CenterActivityKind,
  category: "general" | "technical",
  params: Record<string, string> = {}
) {
  const at = nowIso()
  db.centerActivities.push({ _id: newObjectId(), centerId, kind, category, params, actorId, createdAt: at, updatedAt: at })
}

/** Yangi markaz uchun IT'ga avtomatik "sozlash" vazifasi. */
export function addSetupTask(db: MockDatabase, center: CenterRecord) {
  const at = nowIso()
  db.tasks.push({
    _id: newObjectId(),
    type: "setup",
    title: `${center.name} uchun server va domenni sozlash`,
    centerId: center._id,
    status: "todo",
    dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: at,
    updatedAt: at,
  })
}

type FieldErrors = Record<string, string>

export function validateCenterInput(input: Partial<CreateCenterInput>, partial: boolean): void {
  const errors: FieldErrors = {}
  const required = (path: string, value: string | undefined | null) => {
    if (value === undefined) {
      if (!partial) errors[path] = "required"
    } else if (!value?.trim()) errors[path] = "required"
  }
  required("name", input.name)
  required("city", input.city)
  if (input.contact !== undefined || !partial) {
    required("contact.fullName", input.contact?.fullName ?? (partial ? undefined : ""))
    required("contact.phone", input.contact?.phone ?? (partial ? undefined : ""))
  }
  if (input.service !== undefined || !partial) {
    const start = Date.parse(input.service?.startDate ?? "")
    const end = Date.parse(input.service?.endDate ?? "")
    if (Number.isNaN(start)) errors["service.startDate"] = "invalid"
    if (Number.isNaN(end)) errors["service.endDate"] = "invalid"
    else if (!Number.isNaN(start) && end <= start) errors["service.endDate"] = "date_order"
  }
  if (Object.keys(errors).length > 0) throw new AppError("validation", undefined, errors)
}

export function insertCenter(
  db: MockDatabase,
  user: UserRecord,
  input: CreateCenterInput,
  leadId: ID | null = null
): CenterRecord {
  const at = nowIso()
  const record: CenterRecord = {
    _id: newObjectId(),
    name: input.name.trim(),
    city: input.city.trim(),
    website: input.website?.trim() || null,
    status: "active",
    statusReason: null,
    service: { ...input.service },
    connectedAt: at,
    contact: {
      fullName: input.contact.fullName.trim(),
      phone: input.contact.phone.trim(),
      email: input.contact.email?.trim() || null,
    },
    managerId: user._id,
    notes: input.notes?.trim() || null,
    leadId,
    technical: {
      domain: null,
      serverId: null,
      crmVersion: null,
      crmStatus: "pending",
      responseTimeMs: null,
      lastCheckedAt: null,
    },
    createdAt: at,
    updatedAt: at,
  }
  db.centers.push(record)
  addCenterActivity(db, record._id, user._id, "created", "general")
  addSetupTask(db, record)
  return record
}

function crmStatusForServer(server: ServerRecord): CrmStatus {
  if (server.status === "online") return "online"
  if (server.status === "warning") return "degraded"
  return server.status
}

// --- Service ---

export const centersMockService: CentersService = {
  list(params = {}) {
    return withRequest((db, user) => {
      requireAny(user, "centers:view:all", "centers:view:own")
      const canTechnical = can(user, "centers:technical:view")
      const canContact = can(user, "centers:contact:view")

      // Texnik filtrlar ham texnik ma’lumot hisoblanadi — ruxsatsiz ishlatib bo‘lmaydi.
      if ((params.crmStatus || params.serverId) && !canTechnical) throw new AppError("forbidden")

      const now = new Date()
      let rows = db.centers.filter((record) => canSeeCenter(user, record))
      if (params.status) rows = rows.filter((r) => r.status === params.status)
      if (params.city) rows = rows.filter((r) => r.city === params.city)
      if (params.serviceState) rows = rows.filter((r) => getServiceState(r.service.endDate, now) === params.serviceState)
      if (params.crmStatus) rows = rows.filter((r) => r.technical.crmStatus === params.crmStatus)
      if (params.serverId) rows = rows.filter((r) => r.technical.serverId === params.serverId)
      rows = rows.filter((r) =>
        matchesSearch(
          params.search,
          r.name,
          r.city,
          canContact ? r.contact.fullName : null,
          canContact ? r.contact.phone : null,
          canTechnical ? r.technical.domain : null
        )
      )

      const sortBy = params.sortBy ?? "connectedAt"
      const order = params.sortOrder ?? (sortBy === "connectedAt" ? "desc" : "asc")
      rows = sortItems(
        rows,
        (r) => (sortBy === "serviceEndDate" ? r.service.endDate : sortBy === "connectedAt" ? r.connectedAt : r[sortBy]),
        order
      )

      const page = paginate(rows, params)
      return { ...page, items: page.items.map((record) => toCenter(db, user, record)) }
    })
  },

  getById(id) {
    return withRequest((db, user) => {
      requireAny(user, "centers:view:all", "centers:view:own")
      return toCenter(db, user, findVisibleRecord(db, user, id))
    })
  },

  getStats() {
    return withRequest((db, user) => {
      requireAny(user, "centers:view:all", "centers:view:own")
      const now = new Date()
      const rows = db.centers.filter((record) => canSeeCenter(user, record))
      const active = rows.filter((r) => r.status === "active")
      return {
        total: rows.length,
        active: active.length,
        inactive: rows.length - active.length,
        expiringSoon: active.filter((r) => getServiceState(r.service.endDate, now) === "expiring").length,
        expired: active.filter((r) => getServiceState(r.service.endDate, now) === "expired").length,
        ...(can(user, "centers:technical:view") && {
          crmDown: active.filter((r) => r.technical.crmStatus === "offline").length,
        }),
      }
    })
  },

  getFilterOptions() {
    return withRequest((db, user) => {
      requireAny(user, "centers:view:all", "centers:view:own")
      const visible = db.centers.filter((record) => canSeeCenter(user, record))
      const cities = [...new Set(visible.map((c) => c.city))].sort((a, b) => a.localeCompare(b, "uz"))
      return {
        cities,
        ...(can(user, "centers:technical:view") && {
          servers: sortItems(
            db.servers.map((s) => ({ _id: s._id, name: s.name })),
            (s) => s.name
          ),
        }),
      }
    })
  },

  getActivity(id) {
    return withRequest((db, user) => {
      requireAny(user, "centers:view:all", "centers:view:own")
      const record = findVisibleRecord(db, user, id)
      const canTechnical = can(user, "centers:technical:view")
      const items: CenterActivity[] = db.centerActivities
        .filter((a) => a.centerId === record._id && (a.category === "general" || canTechnical))
        .map((a) => ({ ...a, params: { ...a.params }, actorName: findUserName(db, a.actorId) }))
      return sortItems(items, (a) => a.createdAt, "desc")
    })
  },

  create(input) {
    return withRequest((db, user) => {
      requireAny(user, "centers:create")
      validateCenterInput(input, false)
      const record = insertCenter(db, user, input)
      saveDb()
      return toCenter(db, user, record)
    })
  },

  update(id, input: UpdateCenterInput) {
    return withRequest((db, user) => {
      requireAny(user, "centers:edit:own")
      const record = findVisibleRecord(db, user, id)
      if (record.managerId !== user._id) throw new AppError("forbidden")
      validateCenterInput(input, true)

      // Faqat ruxsat etilgan maydonlar (mass assignment'dan himoya).
      const previousEnd = record.service.endDate
      if (input.name !== undefined) record.name = input.name.trim()
      if (input.city !== undefined) record.city = input.city.trim()
      if (input.website !== undefined) record.website = input.website?.trim() || null
      if (input.notes !== undefined) record.notes = input.notes?.trim() || null
      if (input.contact !== undefined) {
        record.contact = {
          fullName: input.contact.fullName.trim(),
          phone: input.contact.phone.trim(),
          email: input.contact.email?.trim() || null,
        }
      }
      if (input.service !== undefined) record.service = { ...input.service }
      record.updatedAt = nowIso()

      if (record.service.endDate !== previousEnd) {
        addCenterActivity(db, record._id, user._id, "service_extended", "general", { endDate: record.service.endDate })
      } else {
        addCenterActivity(db, record._id, user._id, "info_updated", "general")
      }
      saveDb()
      return toCenter(db, user, record)
    })
  },

  updateService(id, service) {
    return withRequest((db, user) => {
      requireAny(user, "centers:service:manage", "centers:edit:own")
      const record = findVisibleRecord(db, user, id)
      // Direktor — istalgan markaz; sotuv menejeri — faqat o‘ziga biriktirilgan markaz.
      if (!can(user, "centers:service:manage") && record.managerId !== user._id) {
        throw new AppError("forbidden")
      }
      validateCenterInput({ service }, true)
      const previousEnd = record.service.endDate
      record.service = { startDate: service.startDate, endDate: service.endDate }
      record.updatedAt = nowIso()
      if (record.service.endDate !== previousEnd) {
        addCenterActivity(db, record._id, user._id, "service_extended", "general", { endDate: record.service.endDate })
      }
      saveDb()
      return toCenter(db, user, record)
    })
  },

  updateTechnical(id, input) {
    return withRequest((db, user) => {
      requireAny(user, "centers:technical:manage")
      const record = findVisibleRecord(db, user, id)

      if (input.serverId !== undefined && input.serverId !== record.technical.serverId) {
        const server = input.serverId ? db.servers.find((s) => s._id === input.serverId) : null
        if (input.serverId && !server) throw new AppError("validation", undefined, { serverId: "invalid" })
        record.technical.serverId = server?._id ?? null
        if (server) {
          if (record.technical.crmStatus === "pending") {
            // Demo: serverga joylangach birinchi monitoring tekshiruvi natijasi paydo bo‘ladi.
            record.technical.crmStatus = crmStatusForServer(server)
            record.technical.lastCheckedAt = nowIso()
            record.technical.responseTimeMs =
              record.technical.crmStatus === "online" ? 180 + Math.floor(Math.random() * 200) : null
          }
          addCenterActivity(db, record._id, user._id, "server_changed", "technical", { server: server.name })
        }
      }
      if (input.domain !== undefined) record.technical.domain = input.domain?.trim().toLowerCase() || null
      if (input.crmVersion !== undefined && input.crmVersion !== record.technical.crmVersion) {
        record.technical.crmVersion = input.crmVersion?.trim() || null
        if (record.technical.crmVersion) {
          addCenterActivity(db, record._id, user._id, "technical_updated", "technical", {
            version: record.technical.crmVersion,
          })
        }
      }
      record.updatedAt = nowIso()
      saveDb()
      return toCenter(db, user, record)
    })
  },

  setStatus(id, status: CenterStatus, reason?: string) {
    return withRequest((db, user) => {
      requireAny(user, "centers:toggle-status")
      const record = findVisibleRecord(db, user, id)
      const trimmed = reason?.trim() ?? ""
      // Noaktiv qilish sababi majburiy — keyin "nega o‘chirilgan?" degan savolga javob bo‘ladi.
      if (status === "inactive" && trimmed.length < 3) {
        throw new AppError("validation", undefined, { reason: "required" })
      }
      if (record.status !== status) {
        record.status = status
        record.statusReason = status === "inactive" ? trimmed : null
        record.updatedAt = nowIso()
        addCenterActivity(db, record._id, user._id, "status_changed", "general", {
          status,
          ...(status === "inactive" && { reason: trimmed }),
        })
        saveDb()
      }
      return toCenter(db, user, record)
    })
  },
}
