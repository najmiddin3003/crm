/**
 * Toshkent vaqti (Asia/Tashkent, UTC+5, yozgi vaqt yo'q) bo'yicha kun va oy chegaralari.
 * "Muddati o'tgan", "shu oy" kabi hisoblar panel bilan bir xil — kalendar kuni bo'yicha
 * (crm-sotuv-paneli/src/shared/lib/datetime.ts → calendarDaysUntil, monthKey).
 */
const OFFSET_MS = 5 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

/** Toshkentda bugungi kun boshlanishi (UTC sifatida). */
export function startOfTashkentDay(now = new Date()): Date {
  const local = now.getTime() + OFFSET_MS
  return new Date(local - (((local % DAY_MS) + DAY_MS) % DAY_MS) - OFFSET_MS)
}

/** Toshkentdagi joriy oy: [boshlanishi, keyingi oy boshlanishi). */
export function tashkentMonthRange(now = new Date()): { start: Date; end: Date } {
  const local = new Date(now.getTime() + OFFSET_MS)
  const year = local.getUTCFullYear()
  const month = local.getUTCMonth()
  return {
    start: new Date(Date.UTC(year, month, 1) - OFFSET_MS),
    end: new Date(Date.UTC(year, month + 1, 1) - OFFSET_MS),
  }
}
