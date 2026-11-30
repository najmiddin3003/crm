/**
 * Bazadagi markaz → API javobi (panelning `Center` tipi, crm-sotuv-paneli/src/modules/centers/types.ts).
 *
 * Ruxsat bo'yicha qismlar — ruxsat yo'q bo'lsa maydon UMUMAN yo'q (null ham emas):
 *   contact   — `centers:contact:view`
 *   business  — `centers:business:view`  (menejer ismi, izoh, lid)
 *   technical — `centers:technical:view` (domen/SSL holati, server nomi va IP'si)
 * Nomlar saqlanmaydi — har safar "populate" qilinadi (ro'yxat uchun bitta so'rovda hammasi).
 */
import type { Types } from "mongoose"

import type { Permission } from "../../config/rbac.ts"
import { getDomainHealth, getSslStatus, type DomainHealth, type SslStatus } from "../infrastructure/expiry.ts"
import { Domain } from "../infrastructure/domain.model.ts"
import { Server } from "../infrastructure/server.model.ts"
import { User } from "../users/user.model.ts"
import type { CenterRecord } from "./center.model.ts"
import type { CenterStatus, CrmStatus } from "./constants.ts"

export interface Viewer {
  user: { _id: Types.ObjectId }
  permissions: readonly Permission[]
}

export interface CenterView {
  _id: string
  name: string
  city: string
  website: string | null
  status: CenterStatus
  statusReason: string | null
  service: { startDate: Date; endDate: Date }
  connectedAt: Date
  createdAt: Date
  updatedAt: Date
  contact?: { fullName: string; phone: string; email: string | null }
  business?: { managerId: string; managerName: string; notes: string | null; leadId: string | null }
  technical?: {
    domain: string | null
    domainStatus: DomainHealth | null
    sslStatus: SslStatus | null
    sslExpiresAt: Date | null
    serverId: string | null
    serverName: string | null
    serverIp: string | null
    crmVersion: string | null
    crmStatus: CrmStatus
    responseTimeMs: number | null
    lastCheckedAt: Date | null
  }
}

const hex = (id: Types.ObjectId) => id.toHexString()
const unique = (ids: (Types.ObjectId | null)[]) => [...new Map(ids.filter((id) => id !== null).map((id) => [hex(id), id])).values()]

export function can(viewer: Viewer, permission: Permission): boolean {
  return viewer.permissions.includes(permission)
}

export async function toCenterViews(records: CenterRecord[], viewer: Viewer, now = new Date()): Promise<CenterView[]> {
  if (records.length === 0) return []
  const showContact = can(viewer, "centers:contact:view")
  const showBusiness = can(viewer, "centers:business:view")
  const showTechnical = can(viewer, "centers:technical:view")

  const [managers, servers, domains] = await Promise.all([
    showBusiness
      ? User.find({ _id: { $in: unique(records.map((r) => r.managerId)) } }, { fullName: 1 }).lean()
      : [],
    showTechnical
      ? Server.find({ _id: { $in: unique(records.map((r) => r.technical.serverId)) } }, { name: 1, ipAddress: 1 }).lean()
      : [],
    showTechnical
      ? Domain.find({ centerId: { $in: records.map((r) => r._id) } }, { centerId: 1, dnsStatus: 1, expiresAt: 1, ssl: 1 })
          .sort({ _id: 1 })
          .lean()
      : [],
  ])
  const managerNames = new Map(managers.map((user) => [hex(user._id), user.fullName]))
  const serverById = new Map(servers.map((server) => [hex(server._id), server]))
  const domainByCenter = new Map<string, (typeof domains)[number]>()
  for (const domain of domains) {
    // Bir markazda bir nechta domen bo'lsa — birinchi qo'shilgani (panel demo rejimidagidek).
    const key = domain.centerId ? hex(domain.centerId) : null
    if (key && !domainByCenter.has(key)) domainByCenter.set(key, domain)
  }

  return records.map((record) => {
    const view: CenterView = {
      _id: hex(record._id),
      name: record.name,
      city: record.city,
      website: record.website,
      status: record.status,
      statusReason: record.statusReason,
      service: { startDate: record.service.startDate, endDate: record.service.endDate },
      connectedAt: record.connectedAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    }

    if (showContact) {
      const { fullName, phone, email } = record.contact
      view.contact = { fullName, phone, email }
    }

    if (showBusiness) {
      view.business = {
        managerId: hex(record.managerId),
        managerName: managerNames.get(hex(record.managerId)) ?? "",
        notes: record.notes,
        leadId: record.leadId ? hex(record.leadId) : null,
      }
    }

    if (showTechnical) {
      const technical = record.technical
      const server = technical.serverId ? serverById.get(hex(technical.serverId)) : undefined
      const domain = domainByCenter.get(hex(record._id))
      view.technical = {
        domain: technical.domain,
        domainStatus: domain ? getDomainHealth(domain, now) : null,
        sslStatus: domain ? getSslStatus(domain.ssl.expiresAt, now) : null,
        sslExpiresAt: domain?.ssl.expiresAt ?? null,
        serverId: server ? hex(server._id) : null,
        serverName: server?.name ?? null,
        serverIp: server?.ipAddress ?? null,
        crmVersion: technical.crmVersion,
        crmStatus: technical.crmStatus,
        responseTimeMs: technical.responseTimeMs,
        lastCheckedAt: technical.lastCheckedAt,
      }
    }

    return view
  })
}

export async function toCenterView(record: CenterRecord, viewer: Viewer): Promise<CenterView> {
  const [view] = await toCenterViews([record], viewer)
  return view!
}
