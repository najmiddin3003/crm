/**
 * Server metrikalari agenti: har bir VPS da cron orqali har daqiqada `POST /api/agent/metrics`
 * (namuna — agent/metrics-agent.sh). Server o'z kaliti bilan tanitiladi:
 * `Authorization: Bearer crm_agent_…`. Bazada faqat kalitning SHA-256 xeshi saqlanadi
 * (kalit `npm run agent:key -- <server nomi>` bilan bir marta ko'rsatiladi).
 *
 * Agent ulangan serverning holati yuklamadan hisoblanadi; agent 5 daqiqa jim qolsa —
 * `offline` (`markSilentServersOffline`, fon ishi). Texnik ishdagi (`maintenance`) server
 * holati o'zgartirilmaydi.
 */
import { createHash, randomBytes } from "node:crypto"

import { z } from "zod"

import { AppError } from "../../http/errors.ts"
import { parseOrThrow } from "../../http/validate.ts"
import type { ServerStatus } from "../infrastructure/constants.ts"
import { ServerMetric } from "../infrastructure/server-metric.model.ts"
import { Server } from "../infrastructure/server.model.ts"

const KEY_PREFIX = "crm_agent_"
export const AGENT_SILENCE_MS = 5 * 60_000
/** Bitta serverdan metrikalar orasidagi eng qisqa vaqt (agent — har daqiqada; kalit sizib chiqsa ham bazani to'ldirib bo'lmaydi). */
export const AGENT_MIN_INTERVAL_MS = 10_000

/** Yuklama chegaralari: shundan oshsa server `warning`. */
export const LOAD_WARNING = { cpu: 85, ram: 85, disk: 90 } as const

export const generateAgentKey = () => KEY_PREFIX + randomBytes(32).toString("base64url")
export const hashAgentKey = (key: string) => createHash("sha256").update(key).digest("hex")

const percentValue = z.number().min(0).max(100)
export const agentMetricsSchema = z.object({
  cpu: percentValue,
  ram: percentValue,
  disk: percentValue,
  uptimeSeconds: z.number().int().min(0).max(100 * 365 * 24 * 60 * 60),
})

export function statusFromUsage(usage: { cpu: number; ram: number; disk: number }): ServerStatus {
  return usage.cpu >= LOAD_WARNING.cpu || usage.ram >= LOAD_WARNING.ram || usage.disk >= LOAD_WARNING.disk
    ? "warning"
    : "online"
}

const round1 = (value: number) => Math.round(value * 10) / 10

/** `Authorization: Bearer <kalit>` dan kalit; noto'g'ri ko'rinish — `null`. */
export function parseAgentKey(header: string | undefined): string | null {
  const match = /^Bearer (crm_agent_[A-Za-z0-9_-]{20,100})$/.exec(header ?? "")
  return match?.[1] ?? null
}

/** Avval kalit (noma'lum — 401), keyin qiymatlar (noto'g'ri — 400). */
export async function ingestMetrics(key: string, body: unknown, now = new Date()): Promise<void> {
  const server = await Server.findOne({ agentKeyHash: hashAgentKey(key) }, { status: 1, lastCheckedAt: 1 }).lean()
  if (!server) throw new AppError("unauthorized")
  const input = parseOrThrow(agentMetricsSchema, body)
  const elapsed = server.lastCheckedAt ? now.getTime() - server.lastCheckedAt.getTime() : Infinity
  // Ikki tomonga: parallel so'rov `now` olingandan keyin yozib ulgursa, farq manfiy bo'ladi.
  if (Math.abs(elapsed) < AGENT_MIN_INTERVAL_MS) throw new AppError("too_many_requests")

  const usage = { cpu: round1(input.cpu), ram: round1(input.ram), disk: round1(input.disk) }
  const status = server.status === "maintenance" ? "maintenance" : statusFromUsage(usage)
  const set: Record<string, unknown> = { usage, uptimeSeconds: input.uptimeSeconds, lastCheckedAt: now, status }
  if (status !== server.status) set.statusChangedAt = now

  // Faqat o'qilgan holat o'zgarmagan bo'lsa: bir vaqtda kelgan ikki so'rovdan bittasi o'tadi.
  const updated = await Server.updateOne({ _id: server._id, lastCheckedAt: server.lastCheckedAt }, { $set: set }, { timestamps: false })
  if (updated.matchedCount === 0) throw new AppError("too_many_requests")
  await ServerMetric.create({ serverId: server._id, timestamp: now, ...usage })
}

/** Agenti bor, lekin 5 daqiqadan beri metrika yubormagan serverlar — `offline`. */
export async function markSilentServersOffline(now = new Date()): Promise<{ offline: number }> {
  const result = await Server.updateMany(
    {
      agentKeyHash: { $type: "string" },
      status: { $in: ["online", "warning"] },
      lastCheckedAt: { $lt: new Date(now.getTime() - AGENT_SILENCE_MS) },
    },
    { $set: { status: "offline", statusChangedAt: now } },
    { timestamps: false }
  )
  return { offline: result.modifiedCount }
}
