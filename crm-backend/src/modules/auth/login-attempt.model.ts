/**
 * Muvaffaqiyatsiz login urinishlari hisoblagichi (parol tanlashdan himoya).
 * `_id` — `<tur>:<qiymat>:<oyna raqami>` (masalan, `email:it@demo.test:1964416`); oyna tugagach
 * yozuvni MongoDB o'zi o'chiradi. Bazada bo'lgani uchun server qayta ishga tushsa ham saqlanadi.
 */
import { model, Schema } from "mongoose"

import { collectionOptions } from "../../db/schema-helpers.ts"

export interface LoginAttemptRecord {
  _id: string
  count: number
  expiresAt: Date
}

const loginAttemptSchema = new Schema<LoginAttemptRecord>(
  {
    _id: { type: String, required: true, maxlength: 400 },
    count: { type: Number, required: true, min: 0 },
    expiresAt: { type: Date, required: true },
  },
  collectionOptions("login_attempts", false)
)

loginAttemptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const LoginAttempt = model<LoginAttemptRecord>("LoginAttempt", loginAttemptSchema)
