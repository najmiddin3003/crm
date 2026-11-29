import { z } from "zod"

import type { Translator } from "@/i18n"
import { dateKey, fromDateKey } from "@/shared/lib/datetime"
import { normalizeUzPhone } from "@/shared/lib/strings"

import type { Center, CreateCenterInput } from "./types"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const URL_PATTERN = /^https?:\/\/[^\s/$.?#][^\s]*\.[^\s]{2,}$/i
const DOMAIN = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i
const VERSION = /^\d+\.\d+\.\d+$/

/** Markaz qo‘shish / tahrirlash formasi. Sanalar — "YYYY-MM-DD" (input type="date"). */
export function createCenterFormSchema(t: Translator) {
  const text = (min: number, max: number) =>
    z
      .string()
      .trim()
      .min(1, { error: t("centers.validation.required") })
      .min(min, { error: t("centers.validation.tooShort", { min }) })
      .max(max, { error: t("centers.validation.tooLong", { max }) })

  return z
    .object({
      name: text(2, 120),
      city: text(2, 60),
      website: z
        .string()
        .trim()
        .refine((value) => value === "" || URL_PATTERN.test(value), { error: t("centers.validation.url") }),
      contactName: text(3, 100),
      phone: z
        .string()
        .trim()
        .min(1, { error: t("centers.validation.required") })
        .refine((value) => normalizeUzPhone(value) !== null, { error: t("centers.validation.phone") }),
      email: z
        .string()
        .trim()
        .refine((value) => value === "" || EMAIL.test(value), { error: t("centers.validation.email") }),
      startDate: z.string().min(1, { error: t("centers.validation.date") }),
      endDate: z.string().min(1, { error: t("centers.validation.date") }),
      notes: z.string().trim().max(500, { error: t("centers.validation.tooLong", { max: 500 }) }),
    })
    .refine((values) => !values.startDate || !values.endDate || values.endDate > values.startDate, {
      path: ["endDate"],
      error: t("centers.validation.dateOrder"),
    })
}

export type CenterFormValues = z.infer<ReturnType<typeof createCenterFormSchema>>

export const EMPTY_CENTER_FORM: CenterFormValues = {
  name: "",
  city: "",
  website: "",
  contactName: "",
  phone: "",
  email: "",
  startDate: "",
  endDate: "",
  notes: "",
}

export function centerToFormValues(center: Center): CenterFormValues {
  return {
    name: center.name,
    city: center.city,
    website: center.website ?? "",
    contactName: center.contact?.fullName ?? "",
    phone: center.contact?.phone ?? "",
    email: center.contact?.email ?? "",
    startDate: dateKey(center.service.startDate),
    endDate: dateKey(center.service.endDate),
    notes: center.business?.notes ?? "",
  }
}

export function formValuesToInput(values: CenterFormValues): CreateCenterInput {
  return {
    name: values.name.trim(),
    city: values.city.trim(),
    website: values.website.trim() || null,
    contact: {
      fullName: values.contactName.trim(),
      phone: normalizeUzPhone(values.phone) ?? values.phone.trim(),
      email: values.email.trim() || null,
    },
    service: { startDate: fromDateKey(values.startDate), endDate: fromDateKey(values.endDate, true) },
    notes: values.notes.trim() || null,
  }
}

/** Service qaytargan maydon xatolarini (masalan, "contact.phone") forma maydonlariga moslash. */
export const SERVER_FIELD_MAP: Record<string, keyof CenterFormValues> = {
  name: "name",
  city: "city",
  website: "website",
  "contact.fullName": "contactName",
  "contact.phone": "phone",
  "contact.email": "email",
  "service.startDate": "startDate",
  "service.endDate": "endDate",
  notes: "notes",
}

/** IT: texnik ma’lumotlar formasi. */
export function createTechnicalFormSchema(t: Translator) {
  return z.object({
    domain: z
      .string()
      .trim()
      .toLowerCase()
      .refine((value) => value === "" || DOMAIN.test(value), { error: t("centers.validation.domain") }),
    serverId: z.string(),
    crmVersion: z
      .string()
      .trim()
      .refine((value) => value === "" || VERSION.test(value), { error: t("centers.validation.version") }),
  })
}

export type TechnicalFormValues = z.infer<ReturnType<typeof createTechnicalFormSchema>>

/** Noaktiv qilish sababi. */
export function createDeactivateSchema(t: Translator) {
  return z.object({
    reason: z
      .string()
      .trim()
      .min(5, { error: t("centers.validation.reasonRequired") })
      .max(300, { error: t("centers.validation.tooLong", { max: 300 }) }),
  })
}
