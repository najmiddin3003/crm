/**
 * Fon ishlari holati va qulfi — har bir ish uchun bitta hujjat (`_id` — ish nomi).
 * Bir nechta nusxa (pm2 cluster, ikkita server) ishlasa ham ish bir vaqtda faqat bitta joyda
 * bajariladi: `lockedUntil` gacha boshqalar kutadi. Nusxa yiqilsa qulf muddati o'tib o'zi ochiladi.
 */
import { model, Schema } from "mongoose"

import { collectionOptions } from "../db/schema-helpers.ts"

export interface JobLockRecord {
  _id: string
  lockedUntil: Date | null
  owner: string | null
  lastStartedAt: Date | null
  lastFinishedAt: Date | null
  lastDurationMs: number | null
  /** Oxirgi xato matni (muvaffaqiyatli bo'lsa — null). */
  lastError: string | null
}

const jobLockSchema = new Schema<JobLockRecord>(
  {
    _id: { type: String, required: true },
    lockedUntil: { type: Date, default: null },
    owner: { type: String, default: null },
    lastStartedAt: { type: Date, default: null },
    lastFinishedAt: { type: Date, default: null },
    lastDurationMs: { type: Number, default: null },
    lastError: { type: String, default: null, maxlength: 500 },
  },
  collectionOptions("job_locks", false)
)

export const JobLock = model<JobLockRecord>("JobLock", jobLockSchema)
