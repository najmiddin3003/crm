/**
 * Toshkent vaqti (Asia/Tashkent, UTC+5, yozgi vaqt yo'q) bo'yicha kun va oy chegaralari.
 * "Muddati o'tgan", "shu oy" kabi hisoblar panel bilan bir xil — kalendar kuni bo'yicha
 * (crm-sotuv-paneli/src/shared/lib/datetime.ts → calendarDaysUntil, monthKey).
 */
const OFFSET_MS = 5 * 60 * 60 * 1000
export const DAY_MS = 24 * 60 * 60 * 1000

/** MongoDB aggregatsiyasi uchun (`$dateToString`, `timezone`). */
export const TASHKENT_TIMEZONE = "+05:00"

/** Toshkentda bugungi kun boshlanishi (UTC sifatida). */
export function startOfTashkentDay(now = new Date()): Date {
  const local = now.getTime() + OFFSET_MS
  return new Date(local - (((local % DAY_MS) + DAY_MS) % DAY_MS) - OFFSET_MS)
}

/** Toshkentdagi yil va oy (0–11). */
export function tashkentYearMonth(now = new Date()): { year: number; month: number } {
  const local = new Date(now.getTime() + OFFSET_MS)
  return { year: local.getUTCFullYear(), month: local.getUTCMonth() }
}

/** Oy boshlanishi (Toshkent). `month` 0–11 dan chiqsa ham bo'ladi: -1 — o'tgan yil dekabri. */
export function tashkentMonthStart(year: number, month: number): Date {
  return new Date(Date.UTC(year, month, 1) - OFFSET_MS)
}

/** Toshkentdagi joriy oy: [boshlanishi, keyingi oy boshlanishi). */
export function tashkentMonthRange(now = new Date()): { start: Date; end: Date } {
  const { year, month } = tashkentYearMonth(now)
  return { start: tashkentMonthStart(year, month), end: tashkentMonthStart(year, month + 1) }
}

/** "2026-11" — panelning `monthKey` bilan bir xil. */
export function tashkentMonthKey(date: Date): string {
  const { year, month } = tashkentYearMonth(date)
  return `${year}-${String(month + 1).padStart(2, "0")}`
}

/** "2026-11-30" — Toshkent kalendar kuni (panelning `dateKey` bilan bir xil). */
export function tashkentDateKey(date: Date): string {
  return new Date(date.getTime() + OFFSET_MS).toISOString().slice(0, 10)
}

/** Kalendar kunlari farqi (Toshkent): bugun — 0, ertaga — 1, kecha — -1. */
export function calendarDaysUntil(date: Date, now = new Date()): number {
  return Math.round((startOfTashkentDay(date).getTime() - startOfTashkentDay(now).getTime()) / DAY_MS)
}
