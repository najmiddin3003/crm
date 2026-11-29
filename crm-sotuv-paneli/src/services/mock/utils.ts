import type { ListParams, Paginated, SortOrder } from "@/services/core/types"

export { matchesSearch, normalizeText } from "@/shared/lib/strings"

export const DAY_MS = 24 * 60 * 60 * 1000

/** Tarmoq kechikishini taqlid qiladi — yuklanish holatlarini ko‘rish uchun. */
export function delay(minMs = 150, maxMs = 450): Promise<void> {
  const ms = minMs + Math.random() * (maxMs - minMs)
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function nowIso(): string {
  return new Date().toISOString()
}

/** Yangi ObjectId ko‘rinishidagi ID (runtime'da yaratiladigan yozuvlar uchun). */
export function newObjectId(): string {
  const time = Math.floor(Date.now() / 1000).toString(16).padStart(8, "0")
  const bytes = new Uint8Array(8)
  crypto.getRandomValues(bytes)
  return time + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
}

/** Qaytarilgan obyektni o‘zgartirish "bazaga" ta’sir qilmasligi uchun. */
export function clone<T>(value: T): T {
  return structuredClone(value)
}

export function sortItems<T>(
  items: T[],
  accessor: (item: T) => string | number | null,
  order: SortOrder = "asc"
): T[] {
  const direction = order === "asc" ? 1 : -1
  return [...items].sort((a, b) => {
    const va = accessor(a)
    const vb = accessor(b)
    if (va === vb) return 0
    if (va === null) return 1
    if (vb === null) return -1
    if (typeof va === "number" && typeof vb === "number") return (va - vb) * direction
    return String(va).localeCompare(String(vb), "uz") * direction
  })
}

export const DEFAULT_PAGE_SIZE = 10
export const MAX_PAGE_SIZE = 100

export function paginate<T>(items: T[], params: ListParams = {}): Paginated<T> {
  const pageSize = Math.min(Math.max(params.pageSize ?? DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE)
  const totalPages = Math.max(Math.ceil(items.length / pageSize), 1)
  const page = Math.min(Math.max(params.page ?? 1, 1), totalPages)
  const start = (page - 1) * pageSize
  return {
    items: items.slice(start, start + pageSize),
    total: items.length,
    page,
    pageSize,
    totalPages,
  }
}

