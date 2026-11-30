/**
 * Xodimlar — kiruvchi ma'lumot tekshiruvi. Qoidalar panel formasi bilan bir xil
 * (crm-sotuv-paneli/src/modules/users/schemas.ts). `isActive`, `blocked*`, `lastLoginAt`
 * va parol tanadan olinmaydi — ular faqat bloklash / kirish orqali o'zgaradi.
 */
import { z } from "zod"

import { ROLES } from "../../config/rbac.ts"
import { objectIdSchema } from "../../http/ids.ts"
import { listQuerySchema, optionalQuery } from "../../http/list-query.ts"
import { normalizeUzPhone } from "../../lib/text.ts"

/** Kamida `min` belgi; qisqa bo'lsa — `required` (panel demo rejimidagidek). */
const textAtLeast = (min: number, max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((value) => value.length >= min, { params: { code: "required" } })

const userFields = {
  fullName: textAtLeast(3, 100),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
  phone: z
    .string()
    .trim()
    .transform((value, ctx) => {
      const phone = normalizeUzPhone(value)
      if (!phone) ctx.addIssue({ code: "custom", params: { code: "invalid" } })
      return phone ?? value
    }),
  role: z.enum(ROLES),
}

export const createUserSchema = z.object(userFields)
export type CreateUserInput = z.output<typeof createUserSchema>

export const updateUserSchema = z.object(userFields).partial()
export type UpdateUserInput = z.output<typeof updateUserSchema>

export const blockUserSchema = z.object({ reason: textAtLeast(3, 300) })

export const grantAccessSchema = z.object({ userId: objectIdSchema })

export const USER_SORT_FIELDS = ["fullName", "createdAt", "lastLoginAt"] as const
export const USER_STATUSES = ["active", "invited", "blocked"] as const
export type UserStatus = (typeof USER_STATUSES)[number]

export const userListQuerySchema = listQuerySchema(USER_SORT_FIELDS).extend({
  role: optionalQuery(z.enum(ROLES)),
  status: optionalQuery(z.enum(USER_STATUSES)),
  isActive: optionalQuery(z.enum(["true", "false"])).transform((value) =>
    value === undefined ? undefined : value === "true"
  ),
})
export type UserListQuery = z.output<typeof userListQuerySchema>

/** 1–100 oralig'iga keltiriladi, standart — 20. */
export const activityQuerySchema = z.object({
  limit: optionalQuery(z.coerce.number().int()).transform((value) => Math.min(Math.max(value ?? 20, 1), 100)),
})
