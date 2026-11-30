/**
 * Markazlar — kiruvchi ma'lumot tekshiruvi. Qoidalar panel formasi bilan bir xil
 * (crm-sotuv-paneli/src/modules/centers/schemas.ts), lekin backend — yakuniy hakam.
 * Sxemada yo'q maydonlar tashlab yuboriladi (masalan, `managerId`, `status` — o'zgartirib bo'lmaydi).
 */
import { z } from "zod"

import { objectIdSchema } from "../../http/ids.ts"
import { listQuerySchema, optionalQuery } from "../../http/list-query.ts"
import { normalizeUzPhone } from "../../lib/text.ts"
import { CENTER_STATUSES, CRM_STATUSES } from "./constants.ts"
import { SERVICE_STATES } from "./service-state.ts"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const URL_PATTERN = /^https?:\/\/[^\s/$.?#][^\s]*\.[^\s]{2,}$/i
const DOMAIN = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/
const VERSION = /^\d+\.\d+\.\d+$/

const text = (min: number, max: number) => z.string().trim().min(min).max(max)

/**
 * Ixtiyoriy matn: berilmagan — `undefined` (o'zgarmaydi), bo'sh satr yoki null — `null` (tozalanadi),
 * aks holda `rule` bo'yicha tekshiriladi.
 */
const optionalText = (rule: z.ZodString) =>
  z
    .string()
    .trim()
    .nullish()
    .transform((value) => (value === undefined ? undefined : value || null))
    .pipe(rule.nullish())

const isoDate = z.iso.datetime({ offset: true }).transform((value) => new Date(value))

export const servicePeriodSchema = z
  .object({ startDate: isoDate, endDate: isoDate })
  .refine((service) => service.endDate > service.startDate, {
    path: ["endDate"],
    params: { code: "date_order" },
  })

const contactSchema = z.object({
  fullName: text(3, 100),
  phone: z
    .string()
    .trim()
    .min(1)
    .transform((value, ctx) => {
      const phone = normalizeUzPhone(value)
      if (!phone) ctx.addIssue({ code: "custom", params: { code: "invalid" } })
      return phone ?? value
    }),
  email: optionalText(z.string().max(254).regex(EMAIL)).transform((value) => value?.toLowerCase() ?? null),
})

/** Veb-sayt: bo'sh — null, aks holda http(s) manzil (lidni markazga aylantirishda ham). */
export const websiteSchema = optionalText(z.string().max(200).regex(URL_PATTERN))

const centerFields = {
  name: text(2, 120),
  city: text(2, 60),
  website: websiteSchema,
  contact: contactSchema,
  service: servicePeriodSchema,
  notes: optionalText(z.string().max(500)),
}

export const createCenterSchema = z.object(centerFields)
export type CreateCenterInput = z.output<typeof createCenterSchema>

export const updateCenterSchema = z.object(centerFields).partial()
export type UpdateCenterInput = z.output<typeof updateCenterSchema>

export const updateTechnicalSchema = z.object({
  domain: optionalText(z.string().toLowerCase().regex(DOMAIN)),
  serverId: objectIdSchema.nullish(),
  crmVersion: optionalText(z.string().regex(VERSION)),
})
export type UpdateTechnicalInput = z.output<typeof updateTechnicalSchema>

export const setStatusSchema = z.object({
  status: z.enum(CENTER_STATUSES),
  reason: z.string().trim().max(300).nullish(),
})

export const CENTER_SORT_FIELDS = ["name", "city", "connectedAt", "serviceEndDate"] as const

export const centerListQuerySchema = listQuerySchema(CENTER_SORT_FIELDS).extend({
  status: optionalQuery(z.enum(CENTER_STATUSES)),
  serviceState: optionalQuery(z.enum(SERVICE_STATES)),
  crmStatus: optionalQuery(z.enum(CRM_STATUSES)),
  serverId: optionalQuery(objectIdSchema),
  city: optionalQuery(z.string().trim().max(80)),
})
export type CenterListQuery = z.output<typeof centerListQuerySchema>
