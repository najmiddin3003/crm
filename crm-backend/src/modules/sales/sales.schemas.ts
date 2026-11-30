/**
 * Sotuv — kiruvchi ma'lumot tekshiruvi. Qoidalar panel formasi bilan bir xil
 * (crm-sotuv-paneli/src/modules/sales/schemas.ts). `stage`, `managerId`, `convertedCenterId`
 * kabi maydonlar tanadan olinmaydi — ular faqat o'z amallari orqali o'zgaradi.
 */
import { z } from "zod"

import { objectIdSchema } from "../../http/ids.ts"
import { listQuerySchema, optionalQuery } from "../../http/list-query.ts"
import { normalizeUzPhone } from "../../lib/text.ts"
import { servicePeriodSchema, websiteSchema } from "../centers/center.schemas.ts"
import { LEAD_ACTIVITY_TYPES, LEAD_SOURCES, LEAD_STAGES } from "./constants.ts"

const text = (min: number, max: number) => z.string().trim().min(min).max(max)

/** Bo'sh satr yoki null — `null`; berilmagan — `undefined` (o'zgarmaydi). */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value === undefined ? undefined : value || null))

const isoDate = z.iso.datetime({ offset: true }).transform((value) => new Date(value))

const phoneSchema = z
  .string()
  .trim()
  .min(1)
  .transform((value, ctx) => {
    const phone = normalizeUzPhone(value)
    if (!phone) ctx.addIssue({ code: "custom", params: { code: "invalid" } })
    return phone ?? value
  })

/** Summa — so'mda, butun son (12 xonagacha). */
const amountSchema = z.number().int().min(0).max(999_999_999_999).nullable()

const leadFields = {
  centerName: text(2, 120),
  contactName: text(3, 100),
  phone: phoneSchema,
  city: text(2, 60),
  source: z.enum(LEAD_SOURCES),
  dealAmount: amountSchema.optional(),
  nextAction: z.object({ text: text(1, 120), dueAt: isoDate }).nullish(),
  notes: optionalText(500),
}

export const createLeadSchema = z.object(leadFields)
export type CreateLeadInput = z.output<typeof createLeadSchema>

export const updateLeadSchema = z.object(leadFields).partial()
export type UpdateLeadInput = z.output<typeof updateLeadSchema>

/** "won" bu yerda emas — faqat `convert` orqali (markaz yaratiladi). */
export const moveStageSchema = z.object({
  stage: z.enum(LEAD_STAGES.filter((stage) => stage !== "won") as ["new", "contacted", "demo", "negotiation", "lost"]),
  lostReason: z.string().trim().max(300).nullish(),
})

export const convertLeadSchema = z.object({
  service: servicePeriodSchema,
  website: websiteSchema,
  dealAmount: amountSchema.optional(),
})
export type ConvertLeadInput = z.output<typeof convertLeadSchema>

export const addActivitySchema = z.object({
  type: z.enum(LEAD_ACTIVITY_TYPES.filter((type) => type !== "stage_change") as ["call", "meeting", "demo", "note"]),
  text: text(1, 2000),
})

export const LEAD_SORT_FIELDS = ["stageChangedAt", "createdAt", "centerName", "dealAmount", "nextActionDueAt"] as const

export const leadListQuerySchema = listQuerySchema(LEAD_SORT_FIELDS).extend({
  stage: optionalQuery(z.enum(LEAD_STAGES)),
  source: optionalQuery(z.enum(LEAD_SOURCES)),
  managerId: optionalQuery(objectIdSchema),
  nextActionBefore: optionalQuery(isoDate),
})
export type LeadListQuery = z.output<typeof leadListQuerySchema>
