/**
 * Sozlamalar — real backend adapteri. Endpoint'lar docs/API.md → "Sozlamalar".
 * Bot tokeni faqat `connectTelegram` so'rovida ketadi, javoblarda qaytmaydi.
 * `resetDemoData` yo'q — u faqat demo rejimda.
 */
import { http, seg } from "@/services/core/http"

import type { SystemInfo, TelegramSettings } from "../types"
import type { SettingsService } from "./settings.service"

export const settingsApiService: SettingsService = {
  getTelegram: () => http.get<TelegramSettings>("/settings/telegram"),
  connectTelegram: (token) => http.post<TelegramSettings>("/settings/telegram/connect", { token }),
  disconnectTelegram: () => http.delete<TelegramSettings>("/settings/telegram"),
  addTelegramChat: (input) => http.post<TelegramSettings>("/settings/telegram/chats", input),
  updateTelegramChat: (id, input) => http.patch<TelegramSettings>(`/settings/telegram/chats/${seg(id)}`, input),
  removeTelegramChat: (id) => http.delete<TelegramSettings>(`/settings/telegram/chats/${seg(id)}`),
  sendTelegramTest: () => http.post<{ sentTo: number }>("/settings/telegram/test"),
  getSystemInfo: () => http.get<SystemInfo>("/settings/system"),
}
