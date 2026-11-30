/**
 * Bildirishnomalar (docs/API.md → "Bildirishnomalar"). Saqlanmaydi — har so'rovda bazadagi holatdan
 * xodimning ruxsatlariga qarab hisoblanadi (panelning demo rejimi bilan bir xil:
 * crm-sotuv-paneli/src/modules/notifications/api/notifications.mock.ts). Matn yuborilmaydi —
 * faqat `kind` va `params`, panel matnni lug'atdan yasaydi. Telegram xabarlari ham shu turlardan.
 *
 * ID barqaror: tur + obyekt + kun — "o'qilgan" holati shu bo'yicha saqlanadi.
 */
import type { Types } from "mongoose"

import type { Permission } from "../../config/rbac.ts"
import { calendarDaysUntil, DAY_MS, startOfTashkentDay, tashkentDateKey } from "../../lib/datetime.ts"
import { Center } from "../centers/center.model.ts"
import { getServiceState, SERVICE_EXPIRING_DAYS } from "../centers/service-state.ts"
import { Domain } from "../infrastructure/domain.model.ts"
import { DOMAIN_EXPIRING_DAYS, getDomainHealth, getSslStatus, SSL_EXPIRING_DAYS } from "../infrastructure/expiry.ts"
import { ItTask } from "../infrastructure/it-task.model.ts"
import { Server } from "../infrastructure/server.model.ts"
import { OPEN_LEAD_STAGES } from "../sales/constants.ts"
import { Lead } from "../sales/lead.model.ts"
import type { NotificationKind } from "./constants.ts"
import { NotificationRead } from "./notification-read.model.ts"

export type NotificationSeverity = "critical" | "warning" | "info"

export interface AppNotification {
  id: string
  kind: NotificationKind
  severity: NotificationSeverity
  params: Record<string, string>
  /** Bosilganda ochiladigan panel sahifasi. */
  href: string
  createdAt: Date
  read: boolean
}

export interface Recipient {
  user: { _id: Types.ObjectId }
  permissions: readonly Permission[]
}

export type Draft = Omit<AppNotification, "read">

/**
 * Kimga nima ko'rinadi. Xodim uchun — ruxsatlaridan (`scopeFor`), Telegram uchun — butun tizim
 * (`SYSTEM_SCOPE`: har bir chat o'zi tanlagan turlarni oladi).
 */
export interface NotificationScope {
  /** Xizmat muddati: barcha markazlar / faqat o'ziniki. */
  services: "all" | "own" | null
  crmDown: boolean
  /** Serverlar, domen va SSL, sozlash vazifalari. */
  infrastructure: boolean
  /** Lidlar bo'yicha keyingi qadam: barcha menejerlar / faqat o'ziniki. */
  leads: "all" | "own" | null
  /** "own" uchun — xodim ID'si. */
  userId: Types.ObjectId | null
}

export const SYSTEM_SCOPE: NotificationScope = { services: "all", crmDown: true, infrastructure: true, leads: "all", userId: null }

export function scopeFor(recipient: Recipient): NotificationScope {
  const can = (permission: Permission) => recipient.permissions.includes(permission)
  return {
    services: can("centers:service:manage") ? "all" : can("centers:edit:own") ? "own" : null,
    // CRM holati — texnik holatni ko'radigan rahbarga; IT serverlar bo'yicha alohida xabar oladi.
    crmDown: can("centers:technical:view") && !can("infrastructure:view"),
    infrastructure: can("infrastructure:view"),
    leads: can("leads:manage:own") ? "own" : null,
    userId: recipient.user._id,
  }
}

const SEVERITY_ORDER: Record<NotificationSeverity, number> = { critical: 0, warning: 1, info: 2 }

/** Panel sahifalari (crm-sotuv-paneli/src/config/routes.ts → `paths`). */
const paths = {
  center: (id: Types.ObjectId) => `/centers/${id.toHexString()}`,
  server: (id: Types.ObjectId) => `/infrastructure/servers/${id.toHexString()}`,
  domains: (search: string) => `/infrastructure/domains?search=${encodeURIComponent(search)}`,
  lead: (id: Types.ObjectId) => `/sales/leads/${id.toHexString()}`,
}

const daysLeft = (date: Date, now: Date) => String(Math.max(1, Math.ceil((date.getTime() - now.getTime()) / DAY_MS)))

/**
 * Bildirishnomalar: avval muhimlari, ichida — yangilari.
 * Vaqt (va ID) — hodisa boshlangan payt: holat o'zgargan vaqt, muddatlar uchun — ogohlantirish
 * boshlangan kun. Monitoring har tekshiruvda `lastCheckedAt` ni yangilasa ham ID o'zgarmaydi.
 */
export async function buildNotifications(scope: NotificationScope, now = new Date()): Promise<Draft[]> {
  const ownFilter = (mode: "all" | "own") => (mode === "own" ? { managerId: scope.userId } : {})
  const items: Draft[] = []
  const push = (
    kind: NotificationKind,
    severity: NotificationSeverity,
    entityId: Types.ObjectId,
    at: Date,
    href: string,
    params: Record<string, string>
  ) => {
    const createdAt = new Date(Math.min(at.getTime(), now.getTime()))
    items.push({ id: `${kind}:${entityId.toHexString()}:${tashkentDateKey(createdAt)}`, kind, severity, params, href, createdAt })
  }

  // Xizmat muddati — direktor (barcha markazlar), sotuv menejeri (o'z markazlari).
  if (scope.services) {
    const centers = await Center.find(
      {
        status: "active",
        "service.endDate": { $lte: new Date(now.getTime() + SERVICE_EXPIRING_DAYS * DAY_MS) },
        ...ownFilter(scope.services),
      },
      { name: 1, service: 1 }
    ).lean()
    for (const center of centers) {
      const end = center.service.endDate
      const state = getServiceState(end, now)
      if (state === "expiring") {
        push("service_expiring", "warning", center._id, new Date(end.getTime() - SERVICE_EXPIRING_DAYS * DAY_MS), paths.center(center._id), {
          center: center.name,
          days: daysLeft(end, now),
        })
      } else if (state === "expired") {
        push("service_expired", "critical", center._id, end, paths.center(center._id), { center: center.name })
      }
    }
  }

  if (scope.crmDown) {
    const centers = await Center.find(
      { status: "active", "technical.crmStatus": "offline" },
      { name: 1, technical: 1, updatedAt: 1 }
    ).lean()
    for (const center of centers) {
      const since = center.technical.statusChangedAt ?? center.technical.lastCheckedAt ?? center.updatedAt
      push("crm_down", "critical", center._id, since, paths.center(center._id), {
        center: center.name,
      })
    }
  }

  // IT: serverlar, domen va SSL, sozlash kutayotgan markazlar.
  if (scope.infrastructure) {
    const [servers, domains, tasks] = await Promise.all([
      Server.find({ status: { $in: ["offline", "warning"] } }, { name: 1, status: 1, usage: 1, lastCheckedAt: 1, statusChangedAt: 1 }).lean(),
      Domain.find({}, { name: 1, expiresAt: 1, dnsStatus: 1, dnsChangedAt: 1, ssl: 1, updatedAt: 1 }).lean(),
      ItTask.find({ type: "setup", status: { $ne: "done" }, centerId: { $ne: null } }, { centerId: 1, createdAt: 1 }).lean(),
    ])
    for (const server of servers) {
      const since = server.statusChangedAt ?? server.lastCheckedAt
      if (server.status === "offline") {
        push("server_offline", "critical", server._id, since, paths.server(server._id), { server: server.name })
      } else {
        push("server_warning", "warning", server._id, since, paths.server(server._id), {
          server: server.name,
          cpu: String(Math.round(server.usage.cpu)),
          ram: String(Math.round(server.usage.ram)),
        })
      }
    }
    for (const domain of domains) {
      const href = paths.domains(domain.name)
      const health = getDomainHealth(domain, now)
      if (health === "expired") push("domain_expired", "critical", domain._id, domain.expiresAt, href, { domain: domain.name })
      else if (health === "expiring") {
        push("domain_expiring", "warning", domain._id, new Date(domain.expiresAt.getTime() - DOMAIN_EXPIRING_DAYS * DAY_MS), href, {
          domain: domain.name,
          days: daysLeft(domain.expiresAt, now),
        })
      }
      if (domain.dnsStatus === "error") {
        push("dns_error", "critical", domain._id, domain.dnsChangedAt ?? domain.updatedAt, href, { domain: domain.name })
      }
      const sslExpires = domain.ssl.expiresAt
      const ssl = getSslStatus(sslExpires, now)
      if (ssl === "expired") push("ssl_expired", "critical", domain._id, sslExpires, href, { domain: domain.name })
      else if (ssl === "expiring") {
        push("ssl_expiring", "warning", domain._id, new Date(sslExpires.getTime() - SSL_EXPIRING_DAYS * DAY_MS), href, {
          domain: domain.name,
          days: daysLeft(sslExpires, now),
        })
      }
    }
    const centerIds = tasks.map((task) => task.centerId!)
    const names = new Map(
      (await Center.find({ _id: { $in: centerIds } }, { name: 1 }).lean()).map((center) => [center._id.toHexString(), center.name])
    )
    for (const task of tasks) {
      push("setup_pending", "info", task._id, task.createdAt, paths.center(task.centerId!), {
        center: names.get(task.centerId!.toHexString()) ?? "",
      })
    }
  }

  // Sotuv: lidlar bo'yicha keyingi qadam muddati (Toshkent kalendar kuni bo'yicha).
  if (scope.leads) {
    const tomorrow = new Date(startOfTashkentDay(now).getTime() + DAY_MS)
    const leads = await Lead.find(
      { ...ownFilter(scope.leads), stage: { $in: OPEN_LEAD_STAGES }, "nextAction.dueAt": { $lt: tomorrow } },
      { centerName: 1, nextAction: 1 }
    ).lean()
    for (const lead of leads) {
      const action = lead.nextAction!
      const params = { lead: lead.centerName, action: action.text }
      if (calendarDaysUntil(action.dueAt, now) < 0) {
        push("lead_overdue", "warning", lead._id, action.dueAt, paths.lead(lead._id), params)
      } else push("lead_due_today", "info", lead._id, action.dueAt, paths.lead(lead._id), params)
    }
  }

  return items.sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      b.createdAt.getTime() - a.createdAt.getTime() ||
      a.id.localeCompare(b.id)
  )
}

async function readIds(userId: Types.ObjectId): Promise<Set<string>> {
  const record = await NotificationRead.findById(userId).lean()
  return new Set(record?.ids ?? [])
}

/** Faqat hozir mavjud bildirishnomalar saqlanadi — ro'yxat cheksiz o'smaydi. */
async function saveReadIds(userId: Types.ObjectId, ids: Iterable<string>, current: Draft[]) {
  const alive = new Set(current.map((item) => item.id))
  await NotificationRead.updateOne(
    { _id: userId },
    { $set: { ids: [...new Set(ids)].filter((id) => alive.has(id)) } },
    { upsert: true }
  )
}

export async function listNotifications(recipient: Recipient, now = new Date()) {
  const [drafts, read] = await Promise.all([buildNotifications(scopeFor(recipient), now), readIds(recipient.user._id)])
  const items = drafts.map((item) => ({ ...item, read: read.has(item.id) }))
  return { items, unreadCount: items.filter((item) => !item.read).length }
}

export async function markRead(recipient: Recipient, ids: string[], now = new Date()) {
  const [current, read] = await Promise.all([buildNotifications(scopeFor(recipient), now), readIds(recipient.user._id)])
  await saveReadIds(recipient.user._id, [...read, ...ids], current)
}

export async function markAllRead(recipient: Recipient, now = new Date()) {
  const current = await buildNotifications(scopeFor(recipient), now)
  await saveReadIds(
    recipient.user._id,
    current.map((item) => item.id),
    current
  )
}
