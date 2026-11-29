import { z } from "zod"

import type { Translator } from "@/i18n"
import { dateKey, fromDateKey } from "@/shared/lib/datetime"
import { normalizeUzPhone } from "@/shared/lib/strings"

import type { CreateLeadInput, Lead, LeadSource } from "./types"

export const LEAD_SOURCES: readonly LeadSource[] = ["telegram", "instagram", "website", "referral", "call", "event"]

/** Lid formasi. Summa va sana matn sifatida (input), yuborishda o‘giriladi. */
export function createLeadFormSchema(t: Translator) {
  const text = (min: number, max: number) =>
    z
      .string()
      .trim()
      .min(1, { error: t("sales.validation.required") })
      .min(min, { error: t("sales.validation.tooShort", { min }) })
      .max(max, { error: t("sales.validation.tooLong", { max }) })

  return z
    .object({
      centerName: text(2, 120),
      contactName: text(3, 100),
      phone: z
        .string()
        .trim()
        .min(1, { error: t("sales.validation.required") })
        .refine((value) => normalizeUzPhone(value) !== null, { error: t("sales.validation.phone") }),
      city: text(2, 60),
      source: z.enum(LEAD_SOURCES as [LeadSource, ...LeadSource[]]),
      dealAmount: z
        .string()
        .trim()
        .refine((value) => value === "" || /^\d{1,12}$/.test(value.replace(/\s/g, "")), { error: t("sales.validation.amount") }),
      nextActionText: z.string().trim().max(120, { error: t("sales.validation.tooLong", { max: 120 }) }),
      nextActionDue: z.string(),
      notes: z.string().trim().max(500, { error: t("sales.validation.tooLong", { max: 500 }) }),
    })
    .refine((values) => !!values.nextActionText === !!values.nextActionDue, {
      path: ["nextActionDue"],
      error: t("sales.validation.nextActionPair"),
    })
}

export type LeadFormValues = z.infer<ReturnType<typeof createLeadFormSchema>>

export const EMPTY_LEAD_FORM: LeadFormValues = {
  centerName: "",
  contactName: "",
  phone: "",
  city: "",
  source: "telegram",
  dealAmount: "",
  nextActionText: "",
  nextActionDue: "",
  notes: "",
}

export function leadToFormValues(lead: Lead): LeadFormValues {
  return {
    centerName: lead.centerName,
    contactName: lead.contactName,
    phone: lead.phone,
    city: lead.city,
    source: lead.source,
    dealAmount: lead.dealAmount !== null ? String(lead.dealAmount) : "",
    nextActionText: lead.nextAction?.text ?? "",
    nextActionDue: lead.nextAction ? dateKey(lead.nextAction.dueAt) : "",
    notes: lead.notes ?? "",
  }
}

export function leadFormToInput(values: LeadFormValues): CreateLeadInput {
  const amount = values.dealAmount.replace(/\s/g, "")
  return {
    centerName: values.centerName.trim(),
    contactName: values.contactName.trim(),
    phone: normalizeUzPhone(values.phone) ?? values.phone.trim(),
    city: values.city.trim(),
    source: values.source,
    dealAmount: amount ? Number(amount) : null,
    // Keyingi qadam — kun oxirigacha (Toshkent vaqti).
    nextAction:
      values.nextActionText && values.nextActionDue
        ? { text: values.nextActionText.trim(), dueAt: fromDateKey(values.nextActionDue, true) }
        : null,
    notes: values.notes.trim() || null,
  }
}
