/**
 * ID'lar: tashqaridan kelgan `_id` — 24 belgili hex satr (MongoDB ObjectId).
 * Yo'ldagi (`/centers/:id`) noto'g'ri ID — 404 (bunday yozuv yo'q), tanadagi — maydon xatosi.
 */
import { Types } from "mongoose"
import { z } from "zod"

import { AppError } from "./errors.ts"

const OBJECT_ID = /^[0-9a-f]{24}$/i

export const objectIdSchema = z
  .string()
  .regex(OBJECT_ID)
  .transform((value) => new Types.ObjectId(value))

/** Yo'l parametridagi ID; noto'g'ri bo'lsa — `not_found`. */
export function parseIdParam(value: unknown): Types.ObjectId {
  if (typeof value !== "string" || !OBJECT_ID.test(value)) throw new AppError("not_found")
  return new Types.ObjectId(value)
}
