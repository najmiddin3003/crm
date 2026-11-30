/**
 * Telegram sozlamalari (`settings` kolleksiyasida yagona hujjat).
 * Bot tokeni bu yerda hozircha yo'q — 9-bosqichda shifrlangan holda qo'shiladi va hech bir
 * javobda qaytarilmaydi.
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
  },
  collectionOptions("settings", false)
)

export const TelegramSettings = model<TelegramSettingsRecord>("TelegramSettings", telegramSettingsSchema)
