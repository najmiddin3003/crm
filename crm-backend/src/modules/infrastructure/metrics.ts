/**
 * Server monitoring metrikalari (CPU / RAM / Disk, foizda).
 *
 * Agent ulangan server (modules/monitoring/agent.ts) — haqiqiy qiymatlar `server_metrics` dan,
 * har bir oraliq bo'lagi bo'yicha o'rtacha (`aggregateMetrics`); agent jim bo'lgan bo'laklar bo'sh.
 *
 * Agentsiz server — DEMO: panelning demo rejimi bilan aynan bir xil deterministik generator
 * (crm-sotuv-paneli/src/modules/infrastructure/api/infrastructure.mock.ts → generateMetrics).
 * Bir xil vaqt nuqtasi uchun har safar bir xil qiymat.
 */
import type { Types } from "mongoose"

import { ServerMetric } from "./server-metric.model.ts"
import type { ServerRecord } from "./server.model.ts"
import type { MetricRange } from "./infrastructure.schemas.ts"

export interface MetricPoint {
  timestamp: string
  cpu: number
  ram: number
  disk: number
}

const DAY_MS = 24 * 60 * 60 * 1000

export const RANGE_CONFIG: Record<MetricRange, { points: number; stepMs: number }> = {
  "1h": { points: 60, stepMs: 60_000 },
  "24h": { points: 96, stepMs: 15 * 60_000 },
  "7d": { points: 168, stepMs: 60 * 60_000 },
}

/** 0–100 oralig'iga keltirib, bitta kasr xonasigacha yaxlitlaydi. */
export const clampPercent = (value: number) => Math.round(Math.min(100, Math.max(0, value)) * 10) / 10

/** Satrdan barqaror butun son (FNV-1a). */
function hashString(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** Seed asosidagi tasodifiy sonlar (mulberry32). */
function createRandom(seed: number) {
  let state = seed >>> 0
  function next(): number {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    float(min: number, max: number) {
      return Math.round((next() * (max - min) + min) * 10) / 10
    },
  }
}

const hourFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent", hour: "2-digit", hourCycle: "h23" })
const tashkentHour = (time: number) => Number(hourFormatter.format(time))

type MetricServer = Pick<ServerRecord, "_id" | "status" | "usage">

export function generateMetrics(server: MetricServer, range: MetricRange, now = Date.now()): MetricPoint[] {
  const { points, stepMs } = RANGE_CONFIG[range]
  const end = Math.floor(now / stepMs) * stepMs
  const seed = hashString(server._id.toHexString())
  // Ishlamayotgan server: oxirgi 2–19 soat davomida metrikalar nolga tushgan.
  const downSince = server.status === "offline" ? end - ((seed % 18) + 2) * 60 * 60_000 : null
  // Ishlamayotgan server uchun asosiy daraja — tushishidan oldingi odatiy yuklama.
  const base = server.status === "offline" ? { cpu: 45, ram: 58, disk: server.usage.disk } : server.usage

  return Array.from({ length: points }, (_, i) => {
    const time = end - (points - 1 - i) * stepMs
    const rng = createRandom(seed ^ Math.floor(time / stepMs))
    const daily = Math.sin(((tashkentHour(time) - 9) / 24) * Math.PI * 2) * 12 // 15:00 atrofida eng yuqori
    const isDown = downSince !== null && time >= downSince
    const cpu = isDown ? 0 : clampPercent(base.cpu + daily + rng.float(-8, 8))
    const ram = isDown ? 0 : clampPercent(base.ram + daily * 0.4 + rng.float(-4, 4))
    const disk = clampPercent(base.disk - ((end - time) / (7 * DAY_MS)) * 1.5)
    return { timestamp: new Date(time).toISOString(), cpu, ram, disk }
  })
}

/** Agent yuborgan metrikalar: oraliq bo'laklari bo'yicha o'rtacha, eskidan yangiga. */
export async function aggregateMetrics(serverId: Types.ObjectId, range: MetricRange, now = Date.now()): Promise<MetricPoint[]> {
  const { points, stepMs } = RANGE_CONFIG[range]
  const start = Math.floor(now / stepMs) * stepMs - (points - 1) * stepMs
  const millis = { $toLong: "$timestamp" }
  const rows = await ServerMetric.aggregate<{ _id: number; cpu: number; ram: number; disk: number }>([
    { $match: { serverId, timestamp: { $gte: new Date(start) } } },
    {
      $group: {
        _id: { $subtract: [millis, { $mod: [millis, stepMs] }] },
        cpu: { $avg: "$cpu" },
        ram: { $avg: "$ram" },
        disk: { $avg: "$disk" },
      },
    },
    { $sort: { _id: 1 } },
  ])
  return rows.map((row) => ({
    timestamp: new Date(Number(row._id)).toISOString(),
    cpu: clampPercent(row.cpu),
    ram: clampPercent(row.ram),
    disk: clampPercent(row.disk),
  }))
}
