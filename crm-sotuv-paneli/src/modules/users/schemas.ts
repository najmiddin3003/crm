import { z } from "zod"

import { ROLES, type Role } from "@/config/rbac"
import type { Translator } from "@/i18n"
import { normalizeUzPhone } from "@/shared/lib/strings"

import type { User, UserInput } from "./types"

export function createUserFormSchema(t: Translator) {
  return z.object({
    fullName: z.string().trim().min(3, { error: t("users.validation.fullName") }).max(100),
    email: z.string().trim().email({ error: t("users.validation.email") }),
    phone: z
      .string()
      .trim()
      .refine((value) => normalizeUzPhone(value) !== null, { error: t("users.validation.phone") }),
    role: z.enum(ROLES as unknown as [Role, ...Role[]]),
  })
}

export type UserFormValues = z.infer<ReturnType<typeof createUserFormSchema>>

export const EMPTY_USER_FORM: UserFormValues = { fullName: "", email: "", phone: "", role: "sales" }

export const userToFormValues = (user: User): UserFormValues => ({
  fullName: user.fullName,
  email: user.email,
  phone: user.phone,
  role: user.role,
})

export const userFormToInput = (values: UserFormValues): UserInput => ({
  fullName: values.fullName.trim(),
  email: values.email.trim().toLowerCase(),
  phone: normalizeUzPhone(values.phone) ?? values.phone.trim(),
  role: values.role,
})
