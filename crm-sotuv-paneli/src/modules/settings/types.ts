import type { NotificationKind } from "@/modules/notifications/types"
import type { BaseEntity, ISODateString } from "@/services/core/types"

/** Telegram guruh yoki kanal: qaysi bildirishnoma turlari shu chatga yuboriladi. */
export interface TelegramChat extends BaseEntity {
  title: string
  /** Telegram chat ID (guruhlar uchun manfiy, masalan -100…). */
  chatId: string
  isActive: boolean
  kinds: NotificationKind[]
}

/**
 * Telegram sozlamalari. Bot TOKENI bu yerda YO‘Q — u faqat backend'da saqlanadi,
 * frontend faqat ulanganini va bot nomini ko‘radi.
 */
export interface TelegramSettings {
  connected: boolean
  botUsername: string | null
  connectedAt: ISODateString | null
  lastTestAt: ISODateString | null
  chats: TelegramChat[]
}

export interface TelegramChatInput {
  title: string
  chatId: string
  isActive: boolean
  kinds: NotificationKind[]
}

/** Texnik ma’lumot (faqat ko‘rish uchun). */
export interface SystemInfo {
  dataSource: "mock" | "api"
  /** Demo baza tuzilmasi versiyasi (faqat mock rejimda). */
  mockDbVersion: number | null
  seededAt: ISODateString | null
}
