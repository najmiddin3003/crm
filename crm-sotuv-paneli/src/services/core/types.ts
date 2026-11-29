/**
 * Barcha modullar uchun umumiy tiplar.
 * MongoDB'ga mos: `_id` — ObjectId'ning 24 belgili hex ko‘rinishi, sanalar — ISO 8601 (UTC).
 */

export type ID = string

/** ISO 8601 sana-vaqt, UTC: "2026-11-29T10:15:00.000Z". */
export type ISODateString = string

export interface BaseEntity {
  _id: ID
  createdAt: ISODateString
  updatedAt: ISODateString
}

export type SortOrder = "asc" | "desc"

/** Ro‘yxat so‘rovlari uchun umumiy parametrlar (server tomonida sahifalashga tayyor). */
export interface ListParams<TSortField extends string = string> {
  /** 1 dan boshlanadi. */
  page?: number
  pageSize?: number
  search?: string
  sortBy?: TSortField
  sortOrder?: SortOrder
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

/** Sana oralig‘i (filtr va hisobotlar uchun), ikkala chegara ham kiradi. */
export interface DateRange {
  from: ISODateString
  to: ISODateString
}
