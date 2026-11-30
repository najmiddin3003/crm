/**
 * Sozlamalar — Telegram bot va chatlar, tizim ma'lumoti (docs/API.md → "Sozlamalar", IT xodimi).
 * Panelning demo rejimi bilan bir xil qoidalar (crm-sotuv-paneli/src/modules/settings/api/settings.mock.ts).
 *
 * Bot tokeni: faqat `connect` orqali keladi, Telegram'da tekshiriladi va shifrlab saqlanadi.
 * Hech bir javobda, logda qaytarilmaydi. "Ulangan" — faqat haqiqatan token saqlangan bo'lsa
 * (demo ma'lumotda token yo'q, shuning uchun API rejimida bot ulanmagan ko'rinadi).
 */
import { Types } from "mongoose"

import { AppError } from "../../http/errors.ts"
import { decryptSecret, encryptSecret } from "../../lib/secret-box.ts"
import { TelegramUnavailableError, type TelegramClient } from "./telegram-client.ts"
import type { TelegramChatInput, TelegramChatUpdate } from "./settings.schemas.ts"
import {
  TELEGRAM_SETTINGS_ID,
  TelegramSettings,
  type TelegramChatRecord,
  type TelegramSettingsRecord,
} from "./telegram-settings.model.ts"

export interface SettingsDeps {
  telegram: TelegramClient
  /** `SETTINGS_ENCRYPTION_KEY`. Yo'q bo'lsa — botni ulab bo'lmaydi. */
  encryptionKey?: Buffer
}

const TEST_MESSAGE = "✅ CRM Sotuv paneli: sinov xabari. Bildirishnomalar shu chatga keladi."

export interface TelegramView {
  connected: boolean
  botUsername: string | null
  connectedAt: Date | null
  lastTestAt: Date | null
  chats: TelegramChatRecord[]
}

/** Hujjat bo'lmasa (yangi baza) — bo'sh holda yaratiladi. */
async function loadSettings(withToken = false): Promise<TelegramSettingsRecord> {
  const query = TelegramSettings.findOneAndUpdate(
    { _id: TELEGRAM_SETTINGS_ID },
    { $setOnInsert: { _id: TELEGRAM_SETTINGS_ID } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  )
  if (withToken) query.select("+tokenCipher")
  return (await query.lean())!
}

const isConnected = (record: TelegramSettingsRecord) => record.connected && !!record.tokenCipher

function toView(record: TelegramSettingsRecord): TelegramView {
  const connected = isConnected(record)
  return {
    connected,
    botUsername: connected ? record.botUsername : null,
    connectedAt: connected ? record.connectedAt : null,
    lastTestAt: record.lastTestAt,
    chats: record.chats,
  }
}

export async function getTelegram(): Promise<TelegramView> {
  return toView(await loadSettings(true))
}

export async function connectTelegram(deps: SettingsDeps, token: string, now = new Date()): Promise<TelegramView> {
  if (!deps.encryptionKey) {
    throw new AppError("conflict", "Serverda SETTINGS_ENCRYPTION_KEY o'rnatilmagan — botni ulab bo'lmaydi", {
      telegram: "not_configured",
    })
  }
  const username = await deps.telegram.getBotUsername(token).catch((error: unknown) => {
    // Telegram ishlamayapti / javob bermadi — panelga tushunarli 503 (500 "kutilmagan xato" emas).
    if (error instanceof TelegramUnavailableError) throw new AppError("unavailable")
    throw error
  })
  if (!username) throw new AppError("validation", undefined, { token: "invalid" })
  await loadSettings()
  await TelegramSettings.updateOne(
    { _id: TELEGRAM_SETTINGS_ID },
    { $set: { connected: true, botUsername: username, connectedAt: now, tokenCipher: encryptSecret(token, deps.encryptionKey) } }
  )
  return getTelegram()
}

export async function disconnectTelegram(): Promise<TelegramView> {
  await loadSettings()
  await TelegramSettings.updateOne(
    { _id: TELEGRAM_SETTINGS_ID },
    { $set: { connected: false, botUsername: null, connectedAt: null }, $unset: { tokenCipher: 1 } }
  )
  return getTelegram()
}

// --- Chatlar ---

/** Bir xil chat ID ikki marta bo'lmaydi; tekshiruv va yozuv bitta shartli so'rovda. */
export async function addTelegramChat(input: TelegramChatInput, now = new Date()): Promise<TelegramView> {
  await loadSettings()
  const chat = { _id: new Types.ObjectId(), ...input, createdAt: now, updatedAt: now }
  const result = await TelegramSettings.updateOne(
    { _id: TELEGRAM_SETTINGS_ID, "chats.chatId": { $ne: input.chatId } },
    { $push: { chats: chat } },
    { timestamps: false }
  )
  if (result.matchedCount === 0) throw new AppError("conflict", undefined, { chatId: "duplicate" })
  return getTelegram()
}

export async function updateTelegramChat(id: Types.ObjectId, input: TelegramChatUpdate, now = new Date()): Promise<TelegramView> {
  const settings = await loadSettings()
  if (!settings.chats.some((chat) => chat._id.equals(id))) throw new AppError("not_found")

  const changes: Record<string, unknown> = { "chats.$[chat].updatedAt": now }
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) changes[`chats.$[chat].${key}`] = value
  }
  const filter: Record<string, unknown> = { _id: TELEGRAM_SETTINGS_ID, "chats._id": id }
  if (input.chatId !== undefined) {
    filter.chats = { $not: { $elemMatch: { chatId: input.chatId, _id: { $ne: id } } } }
  }
  const result = await TelegramSettings.updateOne(
    filter,
    { $set: changes },
    { arrayFilters: [{ "chat._id": id }], runValidators: true, timestamps: false }
  )
  if (result.matchedCount === 0) {
    const stillThere = await TelegramSettings.exists({ _id: TELEGRAM_SETTINGS_ID, "chats._id": id })
    throw stillThere ? new AppError("conflict", undefined, { chatId: "duplicate" }) : new AppError("not_found")
  }
  return getTelegram()
}

export async function removeTelegramChat(id: Types.ObjectId): Promise<TelegramView> {
  const result = await TelegramSettings.updateOne(
    { _id: TELEGRAM_SETTINGS_ID, "chats._id": id },
    { $pull: { chats: { _id: id } } },
    { timestamps: false }
  )
  if (result.matchedCount === 0) throw new AppError("not_found")
  return getTelegram()
}

// --- Sinov xabari ---

/** Ishlatishga tayyor bot: ochilgan token va aktiv chatlar. Ulanmagan yoki token ochilmasa — `null`. */
export async function loadBot(
  encryptionKey: Buffer | undefined
): Promise<{ token: string; chats: TelegramChatRecord[] } | null> {
  const settings = await loadSettings(true)
  const token = isConnected(settings) && encryptionKey ? decryptSecret(settings.tokenCipher!, encryptionKey) : null
  return token ? { token, chats: settings.chats.filter((chat) => chat.isActive) } : null
}

/** Har bir aktiv chatga sinov xabari. Natija — muvaffaqiyatli yuborilganlar soni. */
export async function sendTelegramTest(deps: SettingsDeps, now = new Date()): Promise<{ sentTo: number }> {
  const bot = await loadBot(deps.encryptionKey)
  if (!bot) throw new AppError("conflict", undefined, { telegram: "not_connected" })
  const { token, chats: active } = bot
  if (active.length === 0) throw new AppError("conflict", undefined, { chats: "empty" })

  const results = await Promise.all(active.map((chat) => deps.telegram.sendMessage(token, chat.chatId, TEST_MESSAGE)))
  await TelegramSettings.updateOne({ _id: TELEGRAM_SETTINGS_ID }, { $set: { lastTestAt: now } })
  return { sentTo: results.filter(Boolean).length }
}

export function getSystemInfo() {
  return { dataSource: "api" as const, mockDbVersion: null, seededAt: null }
}
