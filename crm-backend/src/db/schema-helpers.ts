/**
 * Sxemalar uchun umumiy sozlamalar va tekshiruvlar.
 * Yozuvlar panel bilan kelishilgan ko'rinishda saqlanadi (demo-data/*.json bilan bir xil):
 * `_id` — ObjectId, sanalar — Date, `__v` yo'q, `createdAt`/`updatedAt` — avtomatik.
 */
import type { SchemaOptions } from "mongoose"

export function collectionOptions(collection: string, timestamps = true) {
  // minimize: false — bo'sh obyektlar (masalan, `params: {}`) saqlanadi va javobda ham keladi.
  return { collection, timestamps, versionKey: false, strict: true, minimize: false } satisfies SchemaOptions
}

export const integer = {
  validator: (value: unknown) => value === null || Number.isInteger(value),
  message: "{PATH} butun son bo'lishi kerak",
}

/** Foiz: 0–100. */
export const percent = { type: Number, required: true, min: 0, max: 100 } as const

/** Bo'sh bo'lishi mumkin bo'lgan matn (null). */
export function optionalText(maxlength: number) {
  return { type: String, default: null, trim: true, maxlength }
}

export function requiredText(maxlength: number) {
  return { type: String, required: true, trim: true, maxlength }
}
