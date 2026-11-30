/**
 * Telegram Bot API bilan ishlash. Ilovaga tashqaridan beriladi (`createApp({ telegram })`) —
 * testlarda haqiqiy Telegram'ga so'rov ketmaydi.
 *
 * Token so'rov manzilida bo'ladi, shuning uchun xato xabarlariga manzil ham, asl xato ham
 * qo'shilmaydi (logga token tushmasligi uchun).
 */
const DEFAULT_BASE_URL = "https://api.telegram.org"
const TIMEOUT_MS = 10_000

export interface TelegramClient {
  /** Bot nomi (`@` siz). Telegram tokenni rad etsa — `null`. */
  getBotUsername(token: string): Promise<string | null>
  /** Xabar yuborildimi (chat topilmasa, bot chiqarib yuborilgan bo'lsa — `false`). */
  sendMessage(token: string, chatId: string, text: string): Promise<boolean>
}

export class TelegramUnavailableError extends Error {
  constructor() {
    super("Telegram API javob bermadi")
    this.name = "TelegramUnavailableError"
  }
}

export function createTelegramClient(options: { baseUrl?: string; fetch?: typeof fetch } = {}): TelegramClient {
  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL
  const doFetch = options.fetch ?? fetch

  async function call(token: string, method: string, body?: unknown): Promise<{ status: number; data: unknown }> {
    let response: Response
    try {
      response = await doFetch(`${baseUrl}/bot${token}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body ?? {}),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch {
      throw new TelegramUnavailableError()
    }
    const data = (await response.json().catch(() => null)) as unknown
    if (response.status >= 500 || response.status === 429) throw new TelegramUnavailableError()
    return { status: response.status, data }
  }

  return {
    async getBotUsername(token) {
      const { status, data } = await call(token, "getMe")
      if (status === 401 || status === 404) return null
      const username = (data as { ok?: boolean; result?: { username?: unknown } } | null)?.result?.username
      if (status !== 200 || typeof username !== "string") throw new TelegramUnavailableError()
      return username
    },

    async sendMessage(token, chatId, text) {
      try {
        const { status } = await call(token, "sendMessage", { chat_id: chatId, text, disable_web_page_preview: true })
        return status === 200
      } catch {
        return false
      }
    },
  }
}
