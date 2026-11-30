/**
 * Ro'yxat so'rovlari (docs/API.md → "Umumiy qoidalar"):
 *   so'rov: page (1 dan), pageSize (≤ 100), search, sortBy, sortOrder + modul filtrlari
 *   javob:  { items, total, page, pageSize, totalPages }
 * Sahifa raqami oxirgi sahifadan katta bo'lsa — oxirgi sahifa qaytadi (panel demo rejimidagidek).
 */
import { z } from "zod"

export const DEFAULT_PAGE_SIZE = 10
export const MAX_PAGE_SIZE = 100

export type SortOrder = "asc" | "desc"

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

/** Bo'sh qiymat (`?search=`) — berilmagan deb hisoblanadi. */
export const optionalQuery = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional())

export function listQuerySchema<const Fields extends readonly [string, ...string[]]>(sortFields: Fields) {
  return z.object({
    page: optionalQuery(z.coerce.number().int().min(1)).transform((value) => value ?? 1),
    pageSize: optionalQuery(z.coerce.number().int().min(1).max(MAX_PAGE_SIZE)).transform(
      (value) => value ?? DEFAULT_PAGE_SIZE
    ),
    search: optionalQuery(z.string().trim().max(100)).transform((value) => value || undefined),
    sortBy: optionalQuery(z.enum(sortFields)),
    sortOrder: optionalQuery(z.enum(["asc", "desc"])),
  })
}

/** Jami soni ma'lum bo'lgach: haqiqiy sahifa raqami va nechta yozuv tashlab o'tiladi. */
export function pageWindow(total: number, page: number, pageSize: number) {
  const totalPages = Math.max(Math.ceil(total / pageSize), 1)
  const current = Math.min(page, totalPages)
  return { page: current, totalPages, skip: (current - 1) * pageSize }
}
