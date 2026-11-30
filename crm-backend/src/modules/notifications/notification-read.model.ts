/**
 * Bildirishnomalarning "o'qilgan" holati — har bir xodim uchun bitta hujjat (`_id` — xodim ID).
 * Bildirishnomaning o'zi saqlanmaydi (har so'rovda hisoblanadi), faqat o'qilganlarning barqaror
 * ID'lari. Ro'yxat cheksiz o'smasligi uchun faqat hozir mavjud bildirishnomalar saqlanadi.
 */
import { model, Schema, type Types } from "mongoose"

import { collectionOptions } from "../../db/schema-helpers.ts"

export interface NotificationReadRecord {
  _id: Types.ObjectId
  ids: string[]
  createdAt: Date
  updatedAt: Date
}

const notificationReadSchema = new Schema<NotificationReadRecord>(
  {
    _id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    ids: { type: [{ type: String, maxlength: 120 }], default: [] },
  },
  collectionOptions("notification_reads")
)

export const NotificationRead = model<NotificationReadRecord>("NotificationRead", notificationReadSchema)
