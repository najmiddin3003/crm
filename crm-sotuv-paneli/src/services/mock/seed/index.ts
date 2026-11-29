/**
 * Demo ma’lumotlar generatori. Sanalar `now` ga nisbatan hisoblanadi —
 * muddatlar, ogohlantirishlar va hisobotlar har doim "jonli" ko‘rinadi.
 */
import type { CrmStatus } from "@/modules/centers/types"
import type { PaymentMethod } from "@/modules/finance/types"
import type { LeadSource, LeadStage } from "@/modules/sales/types"

import type {
  CenterActivityRecord,
  CenterRecord,
  DomainRecord,
  LeadActivityRecord,
  LeadRecord,
  MockDatabase,
  ServerRecord,
  StaffActivityRecord,
  TaskRecord,
  TransactionRecord,
  UserRecord,
} from "../db"
import { createRandom } from "../random"
import { DAY_MS } from "../utils"
import {
  CENTER_NOTES,
  CENTER_SEEDS,
  CITIES,
  CRM_VERSIONS,
  DEACTIVATION_REASONS,
  DEMO_USERS,
  LEAD_ACTIVITY_TEXTS,
  LEAD_LINKED_FROM_INDEX,
  LOST_REASONS,
  NEXT_ACTIONS,
  PERSON_NAMES,
  PROSPECT_NAMES,
  REGISTRARS,
  SEED_NUMBER,
  SERVER_SEEDS,
  FINANCE_CANCEL_REASONS,
} from "./constants"

export type SeedData = Omit<MockDatabase, "version" | "seededAt">

const HOUR_MS = 60 * 60 * 1000
const LEAD_SOURCES: LeadSource[] = ["telegram", "telegram", "instagram", "website", "referral", "call", "event"]
const PROSPECT_STAGES: LeadStage[] = [
  ...Array<LeadStage>(6).fill("new"),
  ...Array<LeadStage>(6).fill("contacted"),
  ...Array<LeadStage>(5).fill("demo"),
  ...Array<LeadStage>(4).fill("negotiation"),
  ...Array<LeadStage>(5).fill("lost"),
]

export function createSeed(now: Date): SeedData {
  const rng = createRandom(SEED_NUMBER)
  const nowMs = now.getTime()
  const iso = (ms: number) => new Date(ms).toISOString()
  const ago = (days: number) => nowMs - days * DAY_MS
  const ahead = (days: number) => nowMs + days * DAY_MS
  const notFuture = (ms: number) => Math.min(ms, nowMs)
  const pad2 = (n: number) => String(n).padStart(2, "0")
  const phone = () => `+998 00 ${rng.int(100, 999)} ${pad2(rng.int(0, 99))} ${pad2(rng.int(0, 99))}`

  // --- Xodimlar ---
  const users: UserRecord[] = DEMO_USERS.map((user) => ({
    ...user,
    blockedReason: user.isActive ? null : "Ishdan bo‘shagan",
    blockedAt: user.isActive ? null : iso(ago(45)),
    createdAt: iso(ago(420)),
    updatedAt: iso(ago(rng.int(5, 60))),
    lastLoginAt: user.isActive
      ? iso(nowMs - rng.int(10, 72 * 60) * 60_000)
      : iso(ago(rng.int(60, 120))),
  }))
  const director = users.find((u) => u.role === "director")!
  const itUser = users.find((u) => u.role === "it" && u.isActive)!
  const salesUsers = users.filter((u) => u.role === "sales" && u.isActive)

  // --- Serverlar ---
  const servers: ServerRecord[] = SERVER_SEEDS.map((s, i) => {
    const createdMs = ago(400 - i * 25)
    return {
      _id: rng.objectId(createdMs),
      name: s.name,
      provider: s.provider,
      location: s.location,
      ipAddress: s.ipAddress,
      os: s.os,
      specs: { ...s.specs },
      status: s.status,
      usage: { ...s.usage },
      uptimeSeconds:
        s.status === "offline" ? 0 : rng.int(2, 90) * 86_400 + rng.int(0, 86_399),
      lastCheckedAt: iso(nowMs - rng.int(20, 240) * 1000),
      notes: s.notes,
      createdAt: iso(createdMs),
      updatedAt: iso(ago(rng.int(0, 10))),
    }
  })

  // --- Markazlar, faoliyat tarixi, domenlar, IT vazifalari ---
  const centers: CenterRecord[] = []
  const centerActivities: CenterActivityRecord[] = []
  const domains: DomainRecord[] = []
  const tasks: TaskRecord[] = []
  const monthlyFee = new Map<string, number>()

  CENTER_SEEDS.forEach((seed, i) => {
    const connectedDaysAgo = seed.plan === "pending" ? rng.int(1, 6) : 330 - i * 13 - rng.int(0, 4)
    const connectedMs = ago(connectedDaysAgo) - rng.int(0, 8) * HOUR_MS

    let startMs = connectedMs
    let endMs = connectedMs + 365 * DAY_MS
    if (seed.plan === "expiring") {
      endMs = ahead(rng.int(4, 26))
      startMs = Math.max(connectedMs, endMs - 365 * DAY_MS)
    } else if (seed.plan === "expired") {
      endMs = ago(rng.int(5, 20))
    } else if (seed.plan === "inactive") {
      endMs = ago(rng.int(20, 60))
    }

    const manager = salesUsers[i % salesUsers.length]
    const server = seed.server === null ? null : servers[seed.server]

    let crmStatus: CrmStatus = "pending"
    if (server) {
      if (seed.plan === "inactive") crmStatus = "offline"
      else if (server.status === "online") crmStatus = rng.chance(0.1) ? "degraded" : "online"
      else if (server.status === "warning") crmStatus = rng.chance(0.6) ? "degraded" : "online"
      else crmStatus = server.status // offline | maintenance
    }
    const responseTimeMs =
      crmStatus === "online" ? rng.int(110, 420) : crmStatus === "degraded" ? rng.int(900, 2600) : null

    const apexDomain = `${seed.slug}.test`
    const hasDomain = seed.plan !== "pending" || seed.website

    const center: CenterRecord = {
      _id: rng.objectId(connectedMs),
      name: seed.name,
      city: seed.city,
      website: seed.website ? `https://${apexDomain}` : null,
      status: seed.plan === "inactive" ? "inactive" : "active",
      statusReason: seed.plan === "inactive" ? rng.pick(DEACTIVATION_REASONS) : null,
      service: { startDate: iso(startMs), endDate: iso(endMs) },
      connectedAt: iso(connectedMs),
      contact: {
        fullName: PERSON_NAMES[i % PERSON_NAMES.length],
        phone: phone(),
        email: rng.chance(0.7) ? `info@${apexDomain}` : null,
      },
      managerId: manager._id,
      notes: rng.chance(0.35) ? rng.pick(CENTER_NOTES) : null,
      leadId: null,
      technical: {
        domain: server ? `crm.${apexDomain}` : null,
        serverId: server?._id ?? null,
        crmVersion: server ? rng.pick(CRM_VERSIONS) : null,
        crmStatus,
        responseTimeMs,
        lastCheckedAt: server ? iso(nowMs - rng.int(30, 600) * 1000) : null,
      },
      createdAt: iso(connectedMs),
      updatedAt: iso(ago(rng.int(0, Math.min(connectedDaysAgo, 30)))),
    }
    centers.push(center)
    monthlyFee.set(center._id, rng.int(8, 18) * 250_000)

    const activity = (
      ms: number,
      kind: CenterActivityRecord["kind"],
      category: CenterActivityRecord["category"],
      actorId: string,
      params: Record<string, string> = {}
    ) => {
      const at = notFuture(ms)
      centerActivities.push({
        _id: rng.objectId(at),
        centerId: center._id,
        kind,
        category,
        params,
        actorId,
        createdAt: iso(at),
        updatedAt: iso(at),
      })
    }

    activity(connectedMs, "created", "general", manager._id)
    if (server) {
      activity(connectedMs + rng.int(1, 3) * DAY_MS, "server_changed", "technical", itUser._id, {
        server: server.name,
      })
      if (rng.chance(0.4)) {
        activity(ago(rng.int(1, 20)), "technical_updated", "technical", itUser._id, {
          version: center.technical.crmVersion ?? "",
        })
      }
    }
    if (seed.plan === "expiring" && startMs > connectedMs) {
      activity(startMs, "service_extended", "general", manager._id, { endDate: center.service.endDate })
    }
    if (seed.plan === "inactive") {
      activity(endMs + DAY_MS, "status_changed", "general", director._id, {
        status: "inactive",
        reason: center.statusReason ?? "",
      })
    }

    if (hasDomain) {
      let domainExpiresMs = ahead(rng.int(45, 400))
      if (i === 4 || i === 16) domainExpiresMs = ahead(rng.int(6, 25))
      let sslExpiresMs = ahead(rng.int(16, 88))
      if (i === 2 || i === 19) sslExpiresMs = ahead(rng.int(2, 12))

      domains.push({
        _id: rng.objectId(connectedMs),
        name: apexDomain,
        centerId: center._id,
        registrar: rng.pick(REGISTRARS),
        registeredAt: iso(connectedMs - rng.int(5, 400) * DAY_MS),
        expiresAt: iso(domainExpiresMs),
        autoRenew: rng.chance(0.6),
        dnsStatus: seed.plan === "pending" ? "pending" : i === 11 ? "error" : "ok",
        ssl: { issuer: "Let’s Encrypt", expiresAt: iso(sslExpiresMs) },
        createdAt: iso(connectedMs),
        updatedAt: iso(ago(rng.int(0, 30))),
      })
    }

    if (seed.plan === "pending") {
      tasks.push({
        _id: rng.objectId(connectedMs),
        type: "setup",
        title: `${seed.name} uchun server va domenni sozlash`,
        centerId: center._id,
        status: i === CENTER_SEEDS.length - 2 ? "in_progress" : "todo",
        dueDate: iso(ahead(rng.int(1, 4))),
        createdAt: iso(connectedMs),
        updatedAt: iso(connectedMs),
      })
    } else if (i >= CENTER_SEEDS.length - 6) {
      tasks.push({
        _id: rng.objectId(connectedMs),
        type: "setup",
        title: `${seed.name} uchun server va domenni sozlash`,
        centerId: center._id,
        status: "done",
        dueDate: iso(connectedMs + 3 * DAY_MS),
        createdAt: iso(connectedMs),
        updatedAt: iso(connectedMs + 2 * DAY_MS),
      })
    }
  })

  // Domen muddati yaqinlashganlar uchun uzaytirish vazifalari
  for (const domain of domains) {
    const daysLeft = (Date.parse(domain.expiresAt) - nowMs) / DAY_MS
    if (daysLeft <= 30 && !domain.autoRenew) {
      const createdMs = ago(rng.int(1, 5))
      tasks.push({
        _id: rng.objectId(createdMs),
        type: "renewal",
        title: `${domain.name} domenini uzaytirish`,
        centerId: domain.centerId,
        status: "todo",
        dueDate: iso(Date.parse(domain.expiresAt) - 3 * DAY_MS),
        createdAt: iso(createdMs),
        updatedAt: iso(createdMs),
      })
    }
  }

  // Nosozliklar
  for (const server of servers) {
    if (server.status === "offline" || server.status === "maintenance") {
      const createdMs = nowMs - rng.int(2, 20) * HOUR_MS
      tasks.push({
        _id: rng.objectId(createdMs),
        type: "incident",
        title:
          server.status === "offline"
            ? `${server.name} serveri javob bermayapti`
            : `${server.name}: OT yangilanishini yakunlash`,
        centerId: null,
        status: "in_progress",
        dueDate: iso(ahead(1)),
        createdAt: iso(createdMs),
        updatedAt: iso(createdMs),
      })
    }
  }

  // --- Lidlar va ular bo‘yicha faoliyat ---
  const leads: LeadRecord[] = []
  const leadActivities: LeadActivityRecord[] = []

  const leadActivity = (
    lead: LeadRecord,
    ms: number,
    type: LeadActivityRecord["type"],
    text: string
  ) => {
    const at = notFuture(ms)
    leadActivities.push({
      _id: rng.objectId(at),
      leadId: lead._id,
      type,
      text,
      authorId: lead.managerId,
      createdAt: iso(at),
      updatedAt: iso(at),
    })
  }

  // "Sotildi" — markazga aylangan lidlar
  centers.forEach((center, i) => {
    if (i < LEAD_LINKED_FROM_INDEX) return
    const connectedMs = Date.parse(center.connectedAt)
    const createdMs = connectedMs - rng.int(12, 45) * DAY_MS
    const lead: LeadRecord = {
      _id: rng.objectId(createdMs),
      centerName: center.name,
      contactName: center.contact.fullName,
      phone: center.contact.phone,
      city: center.city,
      source: rng.pick(LEAD_SOURCES),
      stage: "won",
      stageChangedAt: center.connectedAt,
      managerId: center.managerId,
      dealAmount: monthlyFee.get(center._id)! * 12,
      nextAction: null,
      lostReason: null,
      convertedCenterId: center._id,
      notes: null,
      createdAt: iso(createdMs),
      updatedAt: center.connectedAt,
    }
    center.leadId = lead._id
    leads.push(lead)
    leadActivity(lead, createdMs, "call", rng.pick(LEAD_ACTIVITY_TEXTS.call))
    leadActivity(lead, createdMs + rng.int(3, 8) * DAY_MS, "demo", rng.pick(LEAD_ACTIVITY_TEXTS.demo))
    leadActivity(lead, connectedMs, "stage_change", "won")
  })

  // Jarayondagi va rad etilgan lidlar
  PROSPECT_NAMES.forEach((name, j) => {
    const stage = PROSPECT_STAGES[j]
    const manager = salesUsers[j % salesUsers.length]
    const createdDaysAgo = {
      new: rng.int(0, 6),
      contacted: rng.int(4, 20),
      demo: rng.int(10, 35),
      negotiation: rng.int(20, 50),
      lost: rng.int(15, 120),
      won: 0,
    }[stage]
    const createdMs = ago(createdDaysAgo) - rng.int(0, 8) * HOUR_MS
    const stageChangedMs =
      stage === "new" ? createdMs : createdMs + Math.floor((nowMs - createdMs) * rng.float(0.3, 0.9, 2))
    const isOpen = stage !== "lost"

    const lead: LeadRecord = {
      _id: rng.objectId(createdMs),
      centerName: name,
      contactName: PERSON_NAMES[(j + 7) % PERSON_NAMES.length],
      phone: phone(),
      city: rng.pick(CITIES),
      source: rng.pick(LEAD_SOURCES),
      stage,
      stageChangedAt: iso(stageChangedMs),
      managerId: manager._id,
      dealAmount:
        stage === "new" || (stage === "contacted" && rng.chance(0.5))
          ? null
          : rng.int(8, 18) * 250_000 * 12,
      nextAction: isOpen
        ? { text: rng.pick(NEXT_ACTIONS), dueAt: iso(ahead(rng.int(-3, 7)) + rng.int(9, 17) * HOUR_MS) }
        : null,
      lostReason: stage === "lost" ? rng.pick(LOST_REASONS) : null,
      convertedCenterId: null,
      notes: rng.chance(0.3) ? rng.pick(LEAD_ACTIVITY_TEXTS.note) : null,
      createdAt: iso(createdMs),
      updatedAt: iso(stageChangedMs),
    }
    leads.push(lead)

    leadActivity(lead, createdMs, "call", rng.pick(LEAD_ACTIVITY_TEXTS.call))
    if (stage === "demo" || stage === "negotiation") {
      leadActivity(lead, stageChangedMs - DAY_MS, "demo", rng.pick(LEAD_ACTIVITY_TEXTS.demo))
    }
    if (stage !== "new") leadActivity(lead, stageChangedMs, "stage_change", stage)
    if (rng.chance(0.4)) {
      leadActivity(lead, notFuture(stageChangedMs + HOUR_MS), "note", rng.pick(LEAD_ACTIVITY_TEXTS.note))
    }
  })

  // --- Moliya (g‘azna) — oxirgi 12 oy ---
  const transactions: TransactionRecord[] = []
  const transaction = (
    ms: number,
    type: TransactionRecord["type"],
    category: TransactionRecord["category"],
    amount: number,
    description: string,
    method: PaymentMethod,
    centerId: string | null = null
  ) => {
    transactions.push({
      _id: rng.objectId(ms),
      type,
      category,
      amount,
      date: iso(ms),
      description,
      method,
      centerId,
      createdById: director._id,
      status: "active",
      cancelReason: null,
      cancelledAt: null,
      cancelledById: null,
      createdAt: iso(ms),
      updatedAt: iso(ms),
    })
  }

  transaction(ago(365), "income", "other_income", 120_000_000, "Boshlang‘ich kapital", "transfer")

  const providers = [...new Set(SERVER_SEEDS.map((s) => s.provider))]

  for (let m = 11; m >= 0; m--) {
    const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, 1)
    const nextMonthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m + 1, 1)
    const at = (day: number) => monthStart + (day - 1) * DAY_MS + rng.int(4, 12) * HOUR_MS
    // Kelajakdagi sanalar uchun yozuv yaratilmaydi.
    const record = (...args: Parameters<typeof transaction>) => {
      if (args[0] <= nowMs) transaction(...args)
    }

    // Oylik xizmat haqi
    for (const center of centers) {
      const payMs = at(rng.int(1, 10))
      const fee = monthlyFee.get(center._id)!
      if (payMs < Date.parse(center.connectedAt) || payMs > Date.parse(center.service.endDate)) continue
      if (center.technical.crmStatus === "pending" || rng.chance(0.06)) continue
      record(payMs, "income", "subscription", fee, `${center.name} — oylik xizmat haqi`, rng.pick<PaymentMethod>(["transfer", "transfer", "card", "cash"]), center._id)
    }

    // Ulash xizmati — shu oyda ulangan markazlar
    for (const center of centers) {
      const connectedMs = Date.parse(center.connectedAt)
      if (connectedMs >= monthStart && connectedMs < nextMonthStart) {
        record(connectedMs + 2 * HOUR_MS, "income", "setup", rng.int(4, 12) * 500_000, `${center.name} — CRM ulash xizmati`, "transfer", center._id)
      }
    }

    // Chiqimlar
    record(at(5), "expense", "salary", (14 + (11 - m)) * 1_000_000 + rng.int(0, 4) * 250_000, "Xodimlar ish haqi", "transfer")
    record(at(1), "expense", "office", rng.int(7, 9) * 500_000, "Ofis ijarasi va kommunal xizmatlar", "transfer")
    record(at(rng.int(10, 20)), "expense", "marketing", rng.int(8, 14) * 500_000, "Instagram va Telegram reklamasi", "card")
    for (const provider of providers) {
      const cost = SERVER_SEEDS.reduce(
        (sum, s, i) => (s.provider === provider && Date.parse(servers[i].createdAt) < monthStart ? sum + s.monthlyCost : sum),
        0
      )
      if (cost > 0) record(at(3), "expense", "servers", cost, `${provider} — serverlar ijarasi`, "card")
    }
    if (rng.chance(0.35)) {
      record(at(rng.int(5, 25)), "expense", "other_expense", rng.int(1, 6) * 250_000, "Kanselyariya va mayda xarajatlar", "cash")
    }
  }

  for (const domain of domains) {
    const renewedMs = Date.parse(domain.expiresAt) - 365 * DAY_MS
    if (renewedMs > ago(365) && renewedMs <= nowMs) {
      transaction(renewedMs, "expense", "domains", rng.int(1, 3) * 75_000, `${domain.name} domenini uzaytirish`, "card")
    }
  }

  // Bekor qilingan yozuvlar (demo): xato kiritilgan yozuv o‘chirilmaydi — sabab bilan bekor qilinadi.
  const addCancelledCopy = (source: TransactionRecord | undefined, amount: number, reason: string, afterMs: number) => {
    if (!source) return
    const ms = Math.min(Date.parse(source.date) + HOUR_MS, nowMs)
    transaction(ms, source.type, source.category, amount, source.description, source.method, source.centerId)
    const at = iso(Math.min(ms + afterMs, nowMs))
    Object.assign(transactions[transactions.length - 1], {
      status: "cancelled",
      cancelReason: reason,
      cancelledAt: at,
      cancelledById: director._id,
      updatedAt: at,
    })
  }
  const latest = (category: TransactionRecord["category"]) => transactions.findLast((t) => t.category === category)
  const duplicate = latest("subscription")
  addCancelledCopy(duplicate, duplicate?.amount ?? 0, FINANCE_CANCEL_REASONS[0], 3 * HOUR_MS)
  const office = latest("office")
  addCancelledCopy(office, (office?.amount ?? 0) * 10, FINANCE_CANCEL_REASONS[1], DAY_MS)

  transactions.sort((a, b) => a.date.localeCompare(b.date))

  // --- Xodimlar tarixi: bloklangan xodim (sababi bilan) ---
  const staffActivities: StaffActivityRecord[] = users
    .filter((user) => !user.isActive && user.blockedAt)
    .map((user) => ({
      _id: rng.objectId(Date.parse(user.blockedAt!)),
      kind: "blocked" as const,
      actorId: director._id,
      targetId: user._id,
      params: { reason: user.blockedReason ?? "" },
      createdAt: user.blockedAt!,
      updatedAt: user.blockedAt!,
    }))

  return {
    users,
    servers,
    centers,
    centerActivities,
    domains,
    tasks,
    leads,
    leadActivities,
    transactions,
    staffActivities,
  }
}
