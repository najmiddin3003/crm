import { isNotificationKind, NOTIFICATION_KIND_GROUPS } from "@/modules/notifications/kinds"
import { AppError } from "@/services/core/errors"
import type { ID } from "@/services/core/types"
import { requireAny, withRequest } from "@/services/mock/context"
import { MOCK_DB_VERSION, resetDb, saveDb, type MockDatabase } from "@/services/mock/db"
import { clone, newObjectId, nowIso } from "@/services/mock/utils"

import type { TelegramChat, TelegramChatInput, TelegramSettings } from "../types"
import type { SettingsService } from "./settings.service"

/** Telegram bot tokeni ko‘rinishi: "123456789:AA…" (faqat formatni tekshiramiz). */
const TOKEN = /^\d{6,12}:[A-Za-z0-9_-]{30,50}$/
/** Chat ID: shaxsiy (musbat) yoki guruh/kanal (manfiy, odatda -100…). */
const CHAT_ID = /^-?\d{5,16}$/
const DEMO_BOT = "demo_crm_panel_bot"

/** Standart demo sozlamalar: bot ulangan, ikki demo guruh (soxta chat ID'lar). Eksport skripti ham ishlatadi. */
export function createDefaultTelegram(at: string): TelegramSettings {
  return {
    connected: true,
    botUsername: DEMO_BOT,
    connectedAt: at,
    lastTestAt: null,
    chats: [
      {
        _id: newObjectId(),
        title: "IT bo‘limi",
        chatId: "-1000000000001",
        isActive: true,
        kinds: [...NOTIFICATION_KIND_GROUPS.infrastructure, "crm_down", "setup_pending"],
        createdAt: at,
        updatedAt: at,
      },
      {
        _id: newObjectId(),
        title: "Sotuv bo‘limi",
        chatId: "-1000000000002",
        isActive: true,
        kinds: [...NOTIFICATION_KIND_GROUPS.sales, "service_expiring", "service_expired"],
        createdAt: at,
        updatedAt: at,
      },
    ],
  }
}

/** Birinchi murojaatda yaratiladi (eski saqlangan bazada bo‘lmasligi mumkin). */
function getTelegram(db: MockDatabase): TelegramSettings {
  db.telegram ??= createDefaultTelegram(db.seededAt)
  return db.telegram
}

function findChat(settings: TelegramSettings, id: ID): TelegramChat {
  const chat = settings.chats.find((c) => c._id === id)
  if (!chat) throw new AppError("not_found")
  return chat
}

function validateChat(settings: TelegramSettings, input: Partial<TelegramChatInput>, partial: boolean, selfId?: ID) {
  const errors: Record<string, string> = {}
  if (!partial || input.title !== undefined) if ((input.title?.trim().length ?? 0) < 2) errors.title = "required"
  if (!partial || input.chatId !== undefined) if (!CHAT_ID.test(input.chatId?.trim() ?? "")) errors.chatId = "invalid"
  if (!partial || input.kinds !== undefined) {
    if (!input.kinds?.length || !input.kinds.every(isNotificationKind)) errors.kinds = "required"
  }
  if (Object.keys(errors).length > 0) throw new AppError("validation", undefined, errors)
  const chatId = input.chatId?.trim()
  if (chatId && settings.chats.some((c) => c._id !== selfId && c.chatId === chatId)) {
    throw new AppError("conflict", undefined, { chatId: "duplicate" })
  }
}

export const settingsMockService: SettingsService = {
  getTelegram() {
    return withRequest((db, user) => {
      requireAny(user, "settings:manage")
      return clone(getTelegram(db))
    })
  },

  connectTelegram(token) {
    return withRequest((db, user) => {
      requireAny(user, "settings:manage")
      // DEMO: token hech qayerga yuborilmaydi va SAQLANMAYDI — faqat formati tekshiriladi.
      if (!TOKEN.test(token.trim())) throw new AppError("validation", undefined, { token: "invalid" })
      const settings = getTelegram(db)
      Object.assign(settings, { connected: true, botUsername: DEMO_BOT, connectedAt: nowIso() })
      saveDb()
      return clone(settings)
    })
  },

  disconnectTelegram() {
    return withRequest((db, user) => {
      requireAny(user, "settings:manage")
      const settings = getTelegram(db)
      Object.assign(settings, { connected: false, botUsername: null, connectedAt: null })
      saveDb()
      return clone(settings)
    })
  },

  addTelegramChat(input) {
    return withRequest((db, user) => {
      requireAny(user, "settings:manage")
      const settings = getTelegram(db)
      validateChat(settings, input, false)
      const at = nowIso()
      settings.chats.push({
        _id: newObjectId(),
        title: input.title.trim(),
        chatId: input.chatId.trim(),
        isActive: input.isActive,
        kinds: [...new Set(input.kinds)],
        createdAt: at,
        updatedAt: at,
      })
      saveDb()
      return clone(settings)
    })
  },

  updateTelegramChat(id, input) {
    return withRequest((db, user) => {
      requireAny(user, "settings:manage")
      const settings = getTelegram(db)
      const chat = findChat(settings, id)
      validateChat(settings, input, true, id)
      if (input.title !== undefined) chat.title = input.title.trim()
      if (input.chatId !== undefined) chat.chatId = input.chatId.trim()
      if (input.isActive !== undefined) chat.isActive = input.isActive
      if (input.kinds !== undefined) chat.kinds = [...new Set(input.kinds)]
      chat.updatedAt = nowIso()
      saveDb()
      return clone(settings)
    })
  },

  removeTelegramChat(id) {
    return withRequest((db, user) => {
      requireAny(user, "settings:manage")
      const settings = getTelegram(db)
      findChat(settings, id)
      settings.chats = settings.chats.filter((c) => c._id !== id)
      saveDb()
      return clone(settings)
    })
  },

  sendTelegramTest() {
    return withRequest((db, user) => {
      requireAny(user, "settings:manage")
      const settings = getTelegram(db)
      if (!settings.connected) throw new AppError("conflict", undefined, { telegram: "not_connected" })
      const active = settings.chats.filter((c) => c.isActive)
      if (active.length === 0) throw new AppError("conflict", undefined, { chats: "empty" })
      settings.lastTestAt = nowIso()
      saveDb()
      return { sentTo: active.length }
    })
  },

  getSystemInfo() {
    return withRequest((db, user) => {
      requireAny(user, "settings:manage")
      return { dataSource: "mock" as const, mockDbVersion: MOCK_DB_VERSION, seededAt: db.seededAt }
    })
  },

  resetDemoData() {
    return withRequest((_db, user) => {
      requireAny(user, "settings:manage")
      resetDb()
    })
  },
}
