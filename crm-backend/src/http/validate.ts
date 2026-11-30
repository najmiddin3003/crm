/**
 * So'rov ma'lumotini Zod sxemasi bilan tekshirish.
 * Xato bo'lsa — `AppError("validation")` va panel tushunadigan `fieldErrors`:
 *   - maydon yo'q yoki bo'sh  → "required"
 *   - qiymat noto'g'ri         → "invalid"
 *   - maxsus qoida             → refine(..., { params: { code: "future" } }) dagi kod
 */
import type { z } from "zod"

import { AppError, isFieldErrorCode, type FieldErrors } from "./errors.ts"

function valueAt(input: unknown, path: readonly PropertyKey[]): unknown {
  let current = input
  for (const key of path) {
    if (current === null || typeof current !== "object") return undefined
    current = (current as Record<PropertyKey, unknown>)[key]
  }
  return current
}

const isBlank = (value: unknown) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "")

export function toFieldErrors(error: z.ZodError, input: unknown): FieldErrors {
  const result: FieldErrors = {}
  for (const issue of error.issues) {
    if (issue.path.length === 0) continue // butun tana noto'g'ri — maydonga bog'lanmaydi
    const key = issue.path.map(String).join(".")
    if (key in result) continue // har maydon uchun birinchi xato yetarli
    const custom = issue.code === "custom" ? (issue.params as { code?: unknown } | undefined)?.code : undefined
    result[key] = isFieldErrorCode(custom) ? custom : isBlank(valueAt(input, issue.path)) ? "required" : "invalid"
  }
  return result
}

export function parseOrThrow<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
  const result = schema.safeParse(input)
  if (!result.success) throw new AppError("validation", undefined, toFieldErrors(result.error, input))
  return result.data
}
