/**
 * Moliya — kiruvchi ma'lumot tekshiruvi. Qoidalar panel formasi bilan bir xil
 * (crm-sotuv-paneli/src/modules/finance/schemas.ts). `status`, `createdById`, `cancel*`
 * maydonlari tanadan olinmaydi — ular faqat bekor qilish amali orqali o'zgaradi.
 */
import { z } from "zod"

import { objectIdSchema } from "../../http/ids.ts"
import { listQuerySchema, optionalQuery } from "../../http/list-query.ts"
import { DAY_MS, startOfTashkentDay } from "../../lib/datetime.ts"
import {
  isCategoryOfType,
  PAYMENT_METHODS,
  TRANSACTION_CATEGORIES,
  TRANSACTION_STATUSES,
  TRANSACTION_TYPES,
} from "./constants.ts"

const isoDate = z.iso.datetime({ offset: true }).transform((value) => new Date(value))

/** Summa — so'mda, musbat butun son (13 xonagacha, panel formasidagidek). */
const MAX_AMOUNT = 9_999_999_999_999

export const transactionInputSchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES),
    category: z.enum(TRANSACTION_CATEGORIES),
    amount: z.number().int().min(1).max(MAX_AMOUNT),
    // Kelajakdagi sana bilan yozuv kiritilmaydi (Toshkent vaqti bo'yicha bugungacha).
    date: isoDate.refine((date) => date.getTime() < startOfTashkentDay().getTime() + DAY_MS, {
      params: { code: "future" },
    }),
    description: z.string().trim().min(1).max(200),
    method: z.enum(PAYMENT_METHODS),
    centerId: objectIdSchema.nullable(),
  })
  .refine((input) => isCategoryOfType(input.type, input.category), {
    path: ["category"],
    params: { code: "invalid" },
  })
export type TransactionInput = z.output<typeof transactionInputSchema>

export const cancelTransactionSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(300)
    .refine((reason) => reason.length >= 3, { params: { code: "required" } }),
})

const rangeFields = {
  from: optionalQuery(isoDate),
  to: optionalQuery(isoDate),
}

export const TRANSACTION_SORT_FIELDS = ["date", "amount"] as const

export const transactionListQuerySchema = listQuerySchema(TRANSACTION_SORT_FIELDS).extend({
  type: optionalQuery(z.enum(TRANSACTION_TYPES)),
  category: optionalQuery(z.enum(TRANSACTION_CATEGORIES)),
  method: optionalQuery(z.enum(PAYMENT_METHODS)),
  status: optionalQuery(z.enum(TRANSACTION_STATUSES)),
  ...rangeFields,
})
export type TransactionListQuery = z.output<typeof transactionListQuerySchema>

/** Oylar soni 1–36 oralig'iga keltiriladi (panel demo rejimidagidek), standart — 12. */
export const monthlyQuerySchema = z.object({
  months: optionalQuery(z.coerce.number().int()).transform((value) => Math.min(Math.max(value ?? 12, 1), 36)),
})

export const breakdownQuerySchema = z.object({
  type: z.enum(TRANSACTION_TYPES),
  from: isoDate,
  to: isoDate,
})
export type BreakdownQuery = z.output<typeof breakdownQuerySchema>
