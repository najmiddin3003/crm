/**
 * Serverdan (CLI orqali) xodimlarni boshqarish — panelda parol yo'q:
 *   - birinchi direktorni yaratish (yangi, bo'sh baza);
 *   - xodimga parol berish / almashtirish (taklif qilingan xodim shundan keyin kira oladi).
 *
 * Parol almashsa, xodimning barcha ochiq sessiyalari yopiladi. Parol logga va ekranga chiqmaydi.
 */
import { z } from "zod"

import { AppError } from "../../http/errors.ts"
import { parseOrThrow } from "../../http/validate.ts"
import { hashPassword } from "../auth/password.ts"
import { Session } from "../auth/session.model.ts"
import { User } from "./user.model.ts"
import { createUserSchema } from "./users.schemas.ts"

export const PASSWORD_MIN_LENGTH = 10
/** Login'dagi chegara bilan bir xil. */
export const PASSWORD_MAX_LENGTH = 256

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `kamida ${PASSWORD_MIN_LENGTH} belgi`)
  .max(PASSWORD_MAX_LENGTH, `ko'pi bilan ${PASSWORD_MAX_LENGTH} belgi`)
  .refine((value) => value.trim().length === value.length, "boshida va oxirida bo'shliq bo'lmasin")
  .refine((value) => new Set(value).size >= 4, "juda oddiy (kamida 4 xil belgi)")

/** Parol talablariga mosmi; mos bo'lmasa — sabab. */
export function checkPassword(password: string): string | null {
  const result = passwordSchema.safeParse(password)
  return result.success ? null : (result.error.issues[0]?.message ?? "noto'g'ri parol")
}

export interface DirectorInput {
  fullName: string
  email: string
  phone: string
}

export async function createDirector(input: DirectorInput, password: string): Promise<{ id: string; email: string }> {
  const data = parseOrThrow(createUserSchema, { ...input, role: "director" })
  const problem = checkPassword(password)
  if (problem) throw new AppError("validation", `Parol: ${problem}`)
  if (await User.exists({ email: data.email })) {
    throw new AppError("conflict", `${data.email} allaqachon bor — parolni set-password bilan bering`)
  }
  const user = await User.create({
    ...data,
    isActive: true,
    lastLoginAt: null,
    passwordHash: await hashPassword(password),
  })
  return { id: user._id.toHexString(), email: user.email }
}

export async function setPassword(email: string, password: string): Promise<{ fullName: string; closedSessions: number }> {
  const problem = checkPassword(password)
  if (problem) throw new AppError("validation", `Parol: ${problem}`)
  const user = await User.findOne({ email: email.trim().toLowerCase() }, { fullName: 1, isActive: 1 }).lean()
  if (!user) throw new AppError("not_found", `${email} topilmadi`)
  await User.updateOne({ _id: user._id }, { $set: { passwordHash: await hashPassword(password) } })
  const { deletedCount } = await Session.deleteMany({ userId: user._id })
  return { fullName: user.fullName, closedSessions: deletedCount }
}
