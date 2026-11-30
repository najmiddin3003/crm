/**
 * Sozlamalar — kiruvchi ma'lumot tekshiruvi. Qoidalar panelning demo rejimi bilan bir xil
 * (crm-sotuv-paneli/src/modules/settings/api/settings.mock.ts).
 */
import { z } from "zod"

import { NOTIFICATION_KINDS, type NotificationKind } from "../notifications/constants.ts"

/** Bot tokeni ko'rinishi: "123456789:AA…" — Telegram'ga yuborishdan oldin faqat format. */
const TOKEN = /^\d{6,12}:[A-Za-z0-9_-]{30,50}$/
/** Chat ID: shaxsiy (musbat) yoki guruh/kanal (manfiy, odatda -100…). */
const CHAT_ID = /^-?\d{5,16}$/

const isKind = (value: unknown): value is NotificationKind =>
  typeof value === "string" && (NOTIFICATION_KINDS as readonly string[]).includes(value)

export const connectTelegramSchema = z.object({
  token: z
    .string()
    .trim()
    .refine((value) => TOKEN.test(value), { params: { code: "invalid" } }),
})

const chatFields = {
  title: z
    .string()
    .trim()
    .max(120)
    .refine((value) => value.length >= 2, { params: { code: "required" } }),
  chatId: z
    .string()
    .trim()
    .refine((value) => CHAT_ID.test(value), { params: { code: "invalid" } }),
  isActive: z.boolean(),
  /** Kamida bitta, faqat ma'lum turlar; takrorlar olib tashlanadi. */
  kinds: z.unknown().transform((value, ctx): NotificationKind[] => {
    if (!Array.isArray(value) || value.length === 0 || !value.every(isKind)) {
      ctx.addIssue({ code: "custom", params: { code: "required" } })
      return z.NEVER
    }
    return [...new Set(value)]
  }),
}

export const telegramChatSchema = z.object(chatFields)
export type TelegramChatInput = z.output<typeof telegramChatSchema>

export const telegramChatUpdateSchema = z.object(chatFields).partial()
export type TelegramChatUpdate = z.output<typeof telegramChatUpdateSchema>
