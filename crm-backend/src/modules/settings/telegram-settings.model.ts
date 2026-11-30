/**
 * Telegram sozlamalari (`settings` kolleksiyasida yagona hujjat).
 * Bot tokeni — faqat shifrlangan holda (`tokenCipher`, `lib/secret-box.ts`), standart holda
 * so'rovlarda olinmaydi (`select: false`) va hech bir javobda qaytarilmaydi.
 */
import { model, Schema, type Types } from "mongoose"

import { collectionOptions, optionalText, requiredText } from "../../db/schema-helpers.ts"
import { NOTIFICATION_KINDS, type NotificationKind } from "../notifications/constants.ts"

export const TELEGRAM_SETTINGS_ID = "telegram"

export interface TelegramChatRecord {
  _id: Types.ObjectId
  title: string
  /** Telegram chat ID (guruhlar uchun manfiy, masalan -100…). */
  chatId: string
  isActive: boolean
  kinds: NotificationKind[]
  createdAt: Date
  updatedAt: Date
}

export interface TelegramSettingsRecord {
  _id: string
  connected: boolean
  botUsername: string | null
  connectedAt: Date | null
  lastTestAt: Date | null
  chats: TelegramChatRecord[]
  /** Shifrlangan bot tokeni. Yo'q bo'lsa — bot ulanmagan (demo ma'lumotda token yo'q). */
  tokenCipher?: string | null
}

const telegramChatSchema = new Schema<TelegramChatRecord>(
  {
    title: requiredText(120),
    chatId: { type: String, required: true, trim: true, match: /^-?\d{1,20}$/ },
    isActive: { type: Boolean, required: true, default: true },
    kinds: { type: [{ type: String, enum: NOTIFICATION_KINDS }], default: [] },
  },
  { timestamps: true, versionKey: false }
)

const telegramSettingsSchema = new Schema<TelegramSettingsRecord>(
  {
    _id: { type: String, default: TELEGRAM_SETTINGS_ID },
    connected: { type: Boolean, required: true, default: false },
    botUsername: optionalText(64),
    connectedAt: { type: Date, default: null },
    lastTestAt: { type: Date, default: null },
    chats: { type: [telegramChatSchema], default: [] },
    tokenCipher: { type: String, select: false },
  },
  collectionOptions("settings", false)
)

export const TelegramSettings = model<TelegramSettingsRecord>("TelegramSettings", telegramSettingsSchema)
