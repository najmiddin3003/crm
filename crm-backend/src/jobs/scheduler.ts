/**
 * Oddiy fon ishlari rejalashtiruvchisi: har bir ish o'z oralig'ida takrorlanadi.
 * Tashqi navbat (Redis va h.k.) kerak emas — qulf MongoDB'da (`job_locks`).
 *
 * - Ish bir vaqtda faqat bitta nusxada bajariladi (`lockedUntil`).
 * - Bir nechta nusxa bo'lsa ham ish oralig'idan tez-tez ishlamaydi (`lastStartedAt`).
 * - Xato keyingi ishga to'sqinlik qilmaydi: logga va `lastError` ga yoziladi.
 */
import { randomUUID } from "node:crypto"

import type { Logger } from "pino"

import { JobLock } from "./job-lock.model.ts"

export interface Job {
  name: string
  /** Necha millisekundda bir marta. */
  intervalMs: number
  /** Qulf muddati — ish shundan uzoq cho'zilsa, boshqa nusxa uni qayta boshlashi mumkin. */
  leaseMs?: number
  run(now: Date): Promise<unknown>
}

const DEFAULT_LEASE_MS = 10 * 60_000
/** Bir nechta nusxaning taymerlari sal farq qiladi — oraliqning 90% o'tgan bo'lsa yetarli. */
const MIN_GAP_RATIO = 0.9

const isDuplicateKey = (error: unknown) => (error as { code?: unknown }).code === 11000

async function acquire(job: Job, owner: string, now: Date): Promise<boolean> {
  const minGap = Math.floor(job.intervalMs * MIN_GAP_RATIO)
  try {
    const locked = await JobLock.findOneAndUpdate(
      {
        _id: job.name,
        $and: [
          { $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }] },
          { $or: [{ lastStartedAt: null }, { lastStartedAt: { $lte: new Date(now.getTime() - minGap) } }] },
        ],
      },
      { $set: { lockedUntil: new Date(now.getTime() + (job.leaseMs ?? DEFAULT_LEASE_MS)), owner, lastStartedAt: now } },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    ).lean()
    return locked !== null
  } catch (error) {
    // Hujjat bor, lekin shart bajarilmadi (band yoki hali erta) — upsert yangi hujjat ocholmaydi.
    if (isDuplicateKey(error)) return false
    throw error
  }
}

/**
 * Ishni bir marta bajarishga urinadi. `false` — boshqa nusxa band yoki hali vaqti kelmagan.
 * Ishning o'z xatosi tashqariga chiqmaydi (logga va `lastError` ga yoziladi).
 */
export async function runJobOnce(job: Job, options: { logger: Logger; owner?: string; now?: Date }): Promise<boolean> {
  const owner = options.owner ?? randomUUID()
  const now = options.now ?? new Date()
  if (!(await acquire(job, owner, now))) return false

  const started = Date.now()
  let lastError: string | null = null
  try {
    const result = await job.run(now)
    options.logger.debug({ job: job.name, result, ms: Date.now() - started }, "Fon ishi bajarildi")
  } catch (error) {
    lastError = (error instanceof Error ? error.message : String(error)).slice(0, 500)
    options.logger.error({ err: error, job: job.name }, "Fon ishida xato")
  }
  await JobLock.updateOne(
    { _id: job.name, owner },
    { $set: { lockedUntil: null, lastFinishedAt: new Date(), lastDurationMs: Date.now() - started, lastError } }
  )
  return true
}

export interface Scheduler {
  /** Taymerlarni to'xtatadi va boshlangan ishlar tugashini kutadi. */
  stop(): Promise<void>
}

export function startScheduler(jobs: readonly Job[], options: { logger: Logger; initialDelayMs?: number }): Scheduler {
  const owner = randomUUID()
  const timers = new Set<NodeJS.Timeout>()
  const running = new Set<Promise<unknown>>()
  let stopped = false

  const schedule = (job: Job, delay: number) => {
    const timer = setTimeout(() => {
      timers.delete(timer)
      if (stopped) return
      const run = runJobOnce(job, { logger: options.logger, owner })
        .catch((error: unknown) => options.logger.error({ err: error, job: job.name }, "Fon ishini boshlab bo'lmadi"))
        .finally(() => {
          running.delete(run)
          if (!stopped) schedule(job, job.intervalMs)
        })
      running.add(run)
    }, delay)
    timers.add(timer)
  }

  for (const job of jobs) schedule(job, options.initialDelayMs ?? 5_000)
  options.logger.info({ jobs: jobs.map((job) => job.name) }, "Fon ishlari ishga tushdi")

  return {
    async stop() {
      stopped = true
      for (const timer of timers) clearTimeout(timer)
      timers.clear()
      await Promise.allSettled([...running])
    },
  }
}
