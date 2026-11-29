/**
 * Sana va vaqt bilan ishlash. Hammasi `env.timeZone` (Asia/Tashkent) bo‘yicha —
 * server va brauzerda natija bir xil bo‘ladi (hydration xatosi yo‘q).
 * Oy nomlari i18n lug‘atidan olinadi, brauzerning Intl ma’lumotlariga bog‘liq emas.
 */
import { env } from "@/config/env"
import { getT, type MessageKey, type Translator } from "@/i18n"

export type DateInput = string | number | Date

const DAY_MS = 24 * 60 * 60 * 1000
const defaultT = getT()

const partsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: env.timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

export interface ZonedParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

export function getZonedParts(value: DateInput): ZonedParts {
  const parts = partsFormatter.formatToParts(new Date(value))
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0)
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") }
}

const pad2 = (n: number) => String(n).padStart(2, "0")

function monthName(month: number, t: Translator, short = false) {
  return t(`common.${short ? "monthsShort" : "months"}.${month}` as MessageKey)
}

function capitalize(value: string) {
  return value.charAt(0).toLocaleUpperCase("uz") + value.slice(1)
}

/** "2026-11" */
export function monthKey(value: DateInput): string {
  const p = getZonedParts(value)
  return `${p.year}-${pad2(p.month)}`
}

/** "2026-11-29" — `<input type="date">` qiymati ham shu formatda. */
export function dateKey(value: DateInput): string {
  const p = getZonedParts(value)
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`
}

/**
 * - long: "29-noyabr, 2026"
 * - short: "29.11.2026"
 * - monthYear: "Noyabr 2026"
 */
export function formatDate(
  value: DateInput,
  style: "long" | "short" | "monthYear" = "long",
  t: Translator = defaultT
): string {
  const p = getZonedParts(value)
  if (style === "short") return `${pad2(p.day)}.${pad2(p.month)}.${p.year}`
  if (style === "monthYear") return `${capitalize(monthName(p.month, t))} ${p.year}`
  return `${p.day}-${monthName(p.month, t)}, ${p.year}`
}

/** "29.11.2026, 15:18" */
export function formatDateTime(value: DateInput): string {
  const p = getZonedParts(value)
  return `${pad2(p.day)}.${pad2(p.month)}.${p.year}, ${pad2(p.hour)}:${pad2(p.minute)}`
}

/** "15:18" */
export function formatTime(value: DateInput): string {
  const p = getZonedParts(value)
  return `${pad2(p.hour)}:${pad2(p.minute)}`
}

/** "2026-11" → "Noyabr 2026" yoki (short) "noy" — grafik o‘qlari uchun. */
export function formatMonthKey(key: string, short = false, t: Translator = defaultT): string {
  const [year, month] = key.split("-").map(Number)
  return short ? monthName(month, t, true) : `${capitalize(monthName(month, t))} ${year}`
}

/** Mintaqa bo‘yicha kalendar kunlari farqi: bugun = 0, ertaga = 1, kecha = -1. */
export function calendarDaysUntil(value: DateInput, now: DateInput = new Date()): number {
  const a = getZonedParts(now)
  const b = getZonedParts(value)
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / DAY_MS)
}

/** "Bugun", "Ertaga", "5 kundan keyin", "3 kun oldin". */
export function formatRelativeDays(
  value: DateInput,
  now: DateInput = new Date(),
  t: Translator = defaultT
): string {
  const days = calendarDaysUntil(value, now)
  if (days === 0) return t("common.time.today")
  if (days === 1) return t("common.time.tomorrow")
  if (days === -1) return t("common.time.yesterday")
  return days > 0
    ? t("common.time.inDays", { count: days })
    : t("common.time.daysAgo", { count: Math.abs(days) })
}

/** Mintaqadagi mahalliy vaqtni UTC timestamp'ga o‘giradi. */
export function zonedTimeToUtc(year: number, month: number, day: number, hour = 0, minute = 0): number {
  const guess = Date.UTC(year, month - 1, day, hour, minute)
  const p = getZonedParts(guess)
  const offset = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - guess
  return guess - offset
}

/** "2026-11-29" → shu kunning boshlanishi (yoki oxiri) ISO formatda. */
export function fromDateKey(key: string, endOfDay = false): string {
  const [year, month, day] = key.split("-").map(Number)
  const start = zonedTimeToUtc(year, month, day)
  return new Date(endOfDay ? start + DAY_MS - 1 : start).toISOString()
}

/** Oy oralig‘i: "2026-11" → { from: 1-noyabr 00:00, to: 30-noyabr 23:59:59.999 } (ISO). */
export function monthRange(key: string): { from: string; to: string } {
  const [year, month] = key.split("-").map(Number)
  const from = zonedTimeToUtc(year, month, 1)
  const to = zonedTimeToUtc(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1, 1) - 1
  return { from: new Date(from).toISOString(), to: new Date(to).toISOString() }
}

/** Oxirgi `count` oy kalitlari, eskidan yangiga: [..., "2026-10", "2026-11"]. */
export function lastMonthKeys(count: number, now: DateInput = new Date()): string[] {
  const p = getZonedParts(now)
  return Array.from({ length: count }, (_, i) => {
    const offset = count - 1 - i
    const total = p.year * 12 + (p.month - 1) - offset
    return `${Math.floor(total / 12)}-${pad2((total % 12) + 1)}`
  })
}

/** "2026-11-29" + 3 oy → "2027-02-28" (oy oxiridan oshib ketmaydi). */
export function addMonthsToDateKey(key: string, months: number): string {
  const [year, month, day] = key.split("-").map(Number)
  const total = year * 12 + (month - 1) + months
  const nextYear = Math.floor(total / 12)
  const nextMonth = (total % 12) + 1
  const lastDay = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate()
  return `${nextYear}-${pad2(nextMonth)}-${pad2(Math.min(day, lastDay))}`
}
