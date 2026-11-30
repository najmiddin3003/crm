/**
 * Telegram'ga yuborilgan bildirishnomalar: bitta hodisa bitta chatga ikki marta ketmaydi
 * (`chatId` + `notificationId` — unikal). Hodisa ID'si barqaror (tur + obyekt + boshlangan kun).
 *
 * Yozuv 30 kundan keyin o'zi o'chadi — hodisa shuncha vaqt hal bo'lmasa, eslatma qayta keladi.
 */
import { model, Schema, type Types } from "mongoose"

import { collectionOptions } from "../../db/schema-helpers.ts"

export const DELIVERY_TTL_DAYS = 30

export interface TelegramDeliveryRecord {
  _id: Types.ObjectId
  /** Telegram chat ID (sozlamadagi `chats[].chatId`). */
  chatId: string
  notificationId: string
  sentAt: Date
}

const telegramDeliverySchema = new Schema<TelegramDeliveryRecord>(
  {
    chatId: { type: String, required: true, maxlength: 32 },
    notificationId: { type: String, required: true, maxlength: 120 },
    sentAt: { type: Date, required: true },
  },
  collectionOptions("telegram_deliveries", false)
)

telegramDeliverySchema.index({ chatId: 1, notificationId: 1 }, { unique: true })
telegramDeliverySchema.index({ sentAt: 1 }, { expireAfterSeconds: DELIVERY_TTL_DAYS * 24 * 60 * 60 })

export const TelegramDelivery = model<TelegramDeliveryRecord>("TelegramDelivery", telegramDeliverySchema)
