/**
 * Bildirishnomalarni Telegram chatlariga yuborish (fon ishi). Hodisalar panel bilan bir xil
 * hisoblanadi (`buildNotifications`), faqat butun tizim bo'yicha; har bir chat o'zi tanlagan
 * turlarni oladi.
 *
 * Bir hodisa bir chatga ikki marta ketmaydi: avval `telegram_deliveries` ga belgi qo'yiladi
 * (unikal indeks), keyin yuboriladi. Telegram xabarni qabul qilmasa — belgi olib tashlanadi va
 * keyingi safar qayta urinadi. Yangi hodisalar har chatga bitta yig'ma xabar bo'lib boradi.
 */
import type { NotificationKind } from "../notifications/constants.ts"
import { buildNotifications, SYSTEM_SCOPE, type Draft, type NotificationSeverity } from "../notifications/notifications.service.ts"
import { notificationText } from "../notifications/texts.ts"
import { loadBot } from "./settings.service.ts"
import { TelegramDelivery } from "./telegram-delivery.model.ts"
import type { TelegramClient } from "./telegram-client.ts"

export interface TelegramNotifyDeps {
  telegram: TelegramClient
  encryptionKey?: Buffer
  /** Panel manzili (`PANEL_URL`) — bo'lsa, har bir hodisaga havola qo'shiladi. */
  panelUrl?: string
}

export interface TelegramNotifyResult {
  /** Xabar yuborilgan chatlar soni. */
  chats: number
  /** Yetkazilgan hodisalar soni. */
  sent: number
  /** Telegram qabul qilmagan (keyingi safar qayta yuboriladi). */
  failed: number
}

/** Telegram cheklovi 4096 belgi — sarlavha va zaxira bilan. */
const MAX_MESSAGE_LENGTH = 3500
/** Bir chatga bir yurishda — qolgani keyingi safar. */
const MAX_ITEMS_PER_RUN = 100

const ICONS: Record<NotificationSeverity, string> = { critical: "🔴", warning: "🟠", info: "🔵" }

function itemLines(item: Draft, panelUrl: string | undefined): string {
  const line = `${ICONS[item.severity]} ${notificationText(item.kind, item.params)}`
  return panelUrl ? `${line}\n${panelUrl}${item.href}` : line
}

/** Hodisalarni xabarlarga bo'ladi: har biri Telegram chegarasidan oshmaydi. */
export function composeMessages(items: Draft[], panelUrl?: string): { text: string; items: Draft[] }[] {
  const messages: { text: string; items: Draft[] }[] = []
  let current: { lines: string[]; items: Draft[]; length: number } | null = null
  const flush = () => {
    if (!current) return
    const header = `🔔 CRM Sotuv paneli — yangi hodisalar: ${current.items.length}`
    messages.push({ text: [header, "", ...current.lines].join("\n"), items: current.items })
    current = null
  }
  for (const item of items) {
    const lines = itemLines(item, panelUrl)
    if (current && current.length + lines.length + 1 > MAX_MESSAGE_LENGTH) flush()
    current ??= { lines: [], items: [], length: 0 }
    current.lines.push(lines)
    current.items.push(item)
    current.length += lines.length + 1
  }
  flush()
  return messages
}

/** Belgi qo'yadi; natija — shu chaqiruvda belgilangan (avval yuborilmagan) hodisalar. */
async function claim(chatId: string, items: Draft[], now: Date): Promise<Draft[]> {
  if (items.length === 0) return []
  const result = await TelegramDelivery.bulkWrite(
    items.map((item) => ({
      updateOne: {
        filter: { chatId, notificationId: item.id },
        update: { $setOnInsert: { sentAt: now } },
        upsert: true,
      },
    })),
    { ordered: false }
  )
  return Object.keys(result.upsertedIds).map((index) => items[Number(index)]!)
}

export async function dispatchTelegramNotifications(deps: TelegramNotifyDeps, now = new Date()): Promise<TelegramNotifyResult> {
  const result: TelegramNotifyResult = { chats: 0, sent: 0, failed: 0 }
  const bot = await loadBot(deps.encryptionKey)
  if (!bot || bot.chats.length === 0) return result

  const all = await buildNotifications(SYSTEM_SCOPE, now)
  for (const chat of bot.chats) {
    const kinds = new Set<NotificationKind>(chat.kinds)
    const relevant = all.filter((item) => kinds.has(item.kind))
    if (relevant.length === 0) continue

    const delivered = new Set(
      await TelegramDelivery.distinct("notificationId", {
        chatId: chat.chatId,
        notificationId: { $in: relevant.map((item) => item.id) },
      })
    )
    const fresh = relevant.filter((item) => !delivered.has(item.id)).slice(0, MAX_ITEMS_PER_RUN)
    const claimed = await claim(chat.chatId, fresh, now)
    if (claimed.length === 0) continue

    let chatReached = false
    for (const message of composeMessages(claimed, deps.panelUrl)) {
      if (await deps.telegram.sendMessage(bot.token, chat.chatId, message.text)) {
        result.sent += message.items.length
        chatReached = true
      } else {
        result.failed += message.items.length
        await TelegramDelivery.deleteMany({ chatId: chat.chatId, notificationId: { $in: message.items.map((item) => item.id) } })
      }
    }
    if (chatReached) result.chats += 1
  }
  return result
}
