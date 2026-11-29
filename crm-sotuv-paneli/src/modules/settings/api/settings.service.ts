import type { ID } from "@/services/core/types"

import type { SystemInfo, TelegramChatInput, TelegramSettings } from "../types"

/**
 * Sozlamalar service shartnomasi (IT xodimi, `settings:manage`).
 *
 * TELEGRAM — XAVFSIZLIK: bot tokeni faqat `connectTelegram` orqali backend'ga yuboriladi va
 * FAQAT backend'da saqlanadi. Hech bir javobda token qaytarilmaydi; frontend uni saqlamaydi.
 * Xabarlarni backend yuboradi (bildirishnoma turlari `modules/notifications` dagi bilan bir xil),
 * webhook ham backend tomonida sozlanadi.
 */
export interface SettingsService {
  getTelegram(): Promise<TelegramSettings>
  /** Token formati noto‘g‘ri → `validation` (`token`). Backend Telegram'dan bot nomini oladi. */
  connectTelegram(token: string): Promise<TelegramSettings>
  disconnectTelegram(): Promise<TelegramSettings>
  /** Chat ID takrorlansa → `conflict` (`chatId`). Kamida bitta xabar turi tanlanishi kerak. */
  addTelegramChat(input: TelegramChatInput): Promise<TelegramSettings>
  updateTelegramChat(id: ID, input: Partial<TelegramChatInput>): Promise<TelegramSettings>
  /** Chatni ro‘yxatdan olib tashlash (sozlama — tarixiy ma’lumot emas). */
  removeTelegramChat(id: ID): Promise<TelegramSettings>
  /** Bot ulanmagan yoki aktiv chat yo‘q → `conflict`. Natija — xabar yuborilgan chatlar soni. */
  sendTelegramTest(): Promise<{ sentTo: number }>
  getSystemInfo(): Promise<SystemInfo>
  /** Faqat demo rejimda: demo bazani boshlang‘ich holatga qaytaradi (API rejimida bo‘lmaydi). */
  resetDemoData?(): Promise<void>
}
