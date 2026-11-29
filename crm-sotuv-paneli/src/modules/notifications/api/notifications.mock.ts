import { paths } from "@/config/routes"
import { getServiceState, SERVICE_EXPIRING_DAYS } from "@/modules/centers/lib/service-state"
import {
  DOMAIN_EXPIRING_DAYS,
  getDomainHealth,
  getSslStatus,
  SSL_EXPIRING_DAYS,
} from "@/modules/infrastructure/lib/expiry"
import { OPEN_LEAD_STAGES, type LeadStage } from "@/modules/sales/types"
import { can, withRequest } from "@/services/mock/context"
import { findCenterName, saveDb, type MockDatabase, type UserRecord } from "@/services/mock/db"
import { DAY_MS } from "@/services/mock/utils"
import { calendarDaysUntil, dateKey } from "@/shared/lib/datetime"

import type { AppNotification, NotificationKind, NotificationSeverity } from "../types"
import type { NotificationsService } from "./notifications.service"

type Draft = Omit<AppNotification, "read">

const SEVERITY_ORDER: Record<NotificationSeverity, number> = { critical: 0, warning: 1, info: 2 }
const daysLeft = (iso: string, now: number) => String(Math.max(1, Math.ceil((Date.parse(iso) - now) / DAY_MS)))

/** Bazadagi holatdan rolga mos bildirishnomalarni hisoblaydi (backend ham shunday qilishi mumkin). */
function buildNotifications(db: MockDatabase, user: UserRecord, now: number): Draft[] {
  const items: Draft[] = []
  const push = (
    kind: NotificationKind,
    severity: NotificationSeverity,
    entityId: string,
    at: number,
    href: string,
    params: Record<string, string>
  ) => {
    const createdAt = Math.min(at, now)
    items.push({ id: `${kind}:${entityId}:${dateKey(createdAt)}`, kind, severity, params, href, createdAt: new Date(createdAt).toISOString() })
  }

  // Xizmat muddati — direktor (barcha markazlar) va sotuv menejeri (o‘z markazlari)
  const serviceScope = can(user, "centers:service:manage") ? "all" : can(user, "centers:edit:own") ? "own" : null
  if (serviceScope) {
    for (const center of db.centers) {
      if (center.status !== "active") continue
      if (serviceScope === "own" && center.managerId !== user._id) continue
      const state = getServiceState(center.service.endDate, new Date(now))
      const end = Date.parse(center.service.endDate)
      if (state === "expiring") {
        push("service_expiring", "warning", center._id, end - SERVICE_EXPIRING_DAYS * DAY_MS, paths.center(center._id), {
          center: center.name,
          days: daysLeft(center.service.endDate, now),
        })
      } else if (state === "expired") {
        push("service_expired", "critical", center._id, end, paths.center(center._id), { center: center.name })
      }
    }
  }

  // CRM ishlamayapti — texnik holatni ko‘radigan rahbar (IT serverlar bo‘yicha alohida xabar oladi)
  if (can(user, "centers:technical:view") && !can(user, "infrastructure:view")) {
    for (const center of db.centers) {
      if (center.status === "active" && center.technical.crmStatus === "offline") {
        push("crm_down", "critical", center._id, Date.parse(center.technical.lastCheckedAt ?? center.updatedAt), paths.center(center._id), {
          center: center.name,
        })
      }
    }
  }

  // IT: serverlar, domenlar, SSL, sozlash kutayotgan markazlar
  if (can(user, "infrastructure:view")) {
    for (const server of db.servers) {
      const at = Date.parse(server.lastCheckedAt)
      if (server.status === "offline") {
        push("server_offline", "critical", server._id, at, paths.server(server._id), { server: server.name })
      } else if (server.status === "warning") {
        push("server_warning", "warning", server._id, at, paths.server(server._id), {
          server: server.name,
          cpu: String(Math.round(server.usage.cpu)),
          ram: String(Math.round(server.usage.ram)),
        })
      }
    }
    for (const domain of db.domains) {
      const health = getDomainHealth(domain, new Date(now))
      const expires = Date.parse(domain.expiresAt)
      if (health === "expired") push("domain_expired", "critical", domain._id, expires, paths.domains(domain.name), { domain: domain.name })
      else if (health === "expiring") {
        push("domain_expiring", "warning", domain._id, expires - DOMAIN_EXPIRING_DAYS * DAY_MS, paths.domains(domain.name), {
          domain: domain.name,
          days: daysLeft(domain.expiresAt, now),
        })
      }
      if (domain.dnsStatus === "error") {
        push("dns_error", "critical", domain._id, Date.parse(domain.updatedAt), paths.domains(domain.name), { domain: domain.name })
      }
      const ssl = getSslStatus(domain.ssl.expiresAt, new Date(now))
      const sslExpires = Date.parse(domain.ssl.expiresAt)
      if (ssl === "expired") push("ssl_expired", "critical", domain._id, sslExpires, paths.domains(domain.name), { domain: domain.name })
      else if (ssl === "expiring") {
        push("ssl_expiring", "warning", domain._id, sslExpires - SSL_EXPIRING_DAYS * DAY_MS, paths.domains(domain.name), {
          domain: domain.name,
          days: daysLeft(domain.ssl.expiresAt, now),
        })
      }
    }
    for (const task of db.tasks) {
      if (task.type === "setup" && task.status !== "done" && task.centerId) {
        push("setup_pending", "info", task._id, Date.parse(task.createdAt), paths.center(task.centerId), {
          center: findCenterName(db, task.centerId) ?? "",
        })
      }
    }
  }

  // Sotuv: o‘z lidlari bo‘yicha keyingi qadam muddati
  if (can(user, "leads:manage:own")) {
    for (const lead of db.leads) {
      if (lead.managerId !== user._id || !lead.nextAction) continue
      if (!(OPEN_LEAD_STAGES as readonly LeadStage[]).includes(lead.stage)) continue
      const days = calendarDaysUntil(lead.nextAction.dueAt, now)
      const params = { lead: lead.centerName, action: lead.nextAction.text }
      if (days < 0) push("lead_overdue", "warning", lead._id, Date.parse(lead.nextAction.dueAt), paths.lead(lead._id), params)
      else if (days === 0) push("lead_due_today", "info", lead._id, Date.parse(lead.nextAction.dueAt), paths.lead(lead._id), params)
    }
  }

  return items.sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || b.createdAt.localeCompare(a.createdAt)
  )
}

function readSet(db: MockDatabase, userId: string) {
  return new Set(db.notificationReads?.[userId] ?? [])
}

function saveReads(db: MockDatabase, userId: string, ids: Iterable<string>, current: Draft[]) {
  // Faqat hozir mavjud bildirishnomalar saqlanadi — ro‘yxat cheksiz o‘smasligi uchun.
  const alive = new Set(current.map((n) => n.id))
  db.notificationReads = { ...db.notificationReads, [userId]: [...ids].filter((id) => alive.has(id)) }
  saveDb()
}

export const notificationsMockService: NotificationsService = {
  list() {
    return withRequest((db, user) => {
      const read = readSet(db, user._id)
      const items = buildNotifications(db, user, Date.now()).map((n) => ({ ...n, read: read.has(n.id) }))
      return { items, unreadCount: items.filter((n) => !n.read).length }
    })
  },

  markRead(ids) {
    return withRequest((db, user) => {
      const read = readSet(db, user._id)
      for (const id of ids) read.add(id)
      saveReads(db, user._id, read, buildNotifications(db, user, Date.now()))
    })
  },

  markAllRead() {
    return withRequest((db, user) => {
      const current = buildNotifications(db, user, Date.now())
      saveReads(db, user._id, current.map((n) => n.id), current)
    })
  },
}
