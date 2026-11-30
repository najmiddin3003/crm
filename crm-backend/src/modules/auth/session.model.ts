/**
 * Kirish sessiyalari. Brauzerda — httpOnly cookie'dagi tasodifiy token, bazada — faqat uning
 * SHA-256 xeshi (`_id`). Baza nusxasi qo'lga tushsa ham undan sessiyani tiklab bo'lmaydi.
 *
 * Muddati o'tgan sessiyani MongoDB o'zi o'chiradi (TTL indeks, ~1 daqiqa kechikish bilan) —
 * shuning uchun `expiresAt` har bir so'rovda ham tekshiriladi.
 */
import { model, Schema, type Types } from "mongoose"

import { collectionOptions, optionalText } from "../../db/schema-helpers.ts"

export interface SessionRecord {
  _id: string
  userId: Types.ObjectId
  expiresAt: Date
  lastSeenAt: Date
  ip: string | null
  userAgent: string | null
  createdAt: Date
  updatedAt: Date
}

const sessionSchema = new Schema<SessionRecord>(
  {
    _id: { type: String, required: true, match: /^[0-9a-f]{64}$/ },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    expiresAt: { type: Date, required: true },
    lastSeenAt: { type: Date, required: true },
    ip: optionalText(64),
    userAgent: optionalText(300),
  },
  collectionOptions("sessions")
)

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
sessionSchema.index({ userId: 1 })

export const Session = model<SessionRecord>("Session", sessionSchema)
