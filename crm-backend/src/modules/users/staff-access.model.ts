/**
 * Xodimlarni boshqarish huquqi kimga topshirilgan (`settings` kolleksiyasida yagona hujjat).
 * `delegatedTo: null` — huquq faqat direktorda.
 */
import { model, Schema, type Types } from "mongoose"

import { collectionOptions } from "../../db/schema-helpers.ts"

export const STAFF_ACCESS_ID = "staff_access"

export interface StaffAccessRecord {
  _id: string
  delegatedTo: Types.ObjectId | null
  delegatedAt: Date | null
  delegatedById: Types.ObjectId | null
  /**
   * Har bir xodim o'zgarishida oshiriladi. Parallel tranzaksiyalar shu hujjatga yozgani uchun
   * to'qnashadi va ketma-ket bajariladi — masalan, ikki direktor bir vaqtda bir-birini bloklasa,
   * "oxirgi aktiv direktor" tekshiruvi chetlab o'tilmaydi. Birinchi o'zgarishgacha yo'q.
   */
  revision?: number
}

const staffAccessSchema = new Schema<StaffAccessRecord>(
  {
    _id: { type: String, default: STAFF_ACCESS_ID },
    delegatedTo: { type: Schema.Types.ObjectId, ref: "User", default: null },
    delegatedAt: { type: Date, default: null },
    delegatedById: { type: Schema.Types.ObjectId, ref: "User", default: null },
    revision: { type: Number },
  },
  collectionOptions("settings", false)
)

export const StaffAccess = model<StaffAccessRecord>("StaffAccess", staffAccessSchema)
