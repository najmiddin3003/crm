import { z } from "zod"

import type { Translator } from "@/i18n"
import { dateKey, fromDateKey } from "@/shared/lib/datetime"

import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type CreateTransactionInput,
  type PaymentMethod,
  type Transaction,
  type TransactionCategory,
  type TransactionType,
} from "./types"

export const PAYMENT_METHODS: readonly PaymentMethod[] = ["transfer", "card", "cash"]

export const categoriesFor = (type: TransactionType): readonly TransactionCategory[] =>
  type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES

/** Kirim/chiqim formasi. Summa va sana matn sifatida (input), yuborishda o‘giriladi. */
export function createTransactionFormSchema(t: Translator) {
  return z
    .object({
      type: z.enum(["income", "expense"]),
      category: z.string().min(1, { error: t("finance.validation.required") }),
      amount: z
        .string()
        .trim()
        .min(1, { error: t("finance.validation.required") })
        .refine((value) => /^\d{1,13}$/.test(value.replace(/\s/g, "")) && Number(value.replace(/\s/g, "")) > 0, {
          error: t("finance.validation.amount"),
        }),
      date: z
        .string()
        .min(1, { error: t("finance.validation.required") })
        .refine((value) => value <= dateKey(new Date()), { error: t("finance.validation.future") }),
      method: z.enum(PAYMENT_METHODS as [PaymentMethod, ...PaymentMethod[]]),
      centerId: z.string(),
      description: z
        .string()
        .trim()
        .min(1, { error: t("finance.validation.required") })
        .max(200, { error: t("finance.validation.tooLong", { max: 200 }) }),
    })
    .refine((values) => categoriesFor(values.type).includes(values.category as TransactionCategory), {
      path: ["category"],
      error: t("finance.validation.required"),
    })
}

export type TransactionFormValues = z.infer<ReturnType<typeof createTransactionFormSchema>>

export function emptyTransactionForm(type: TransactionType): TransactionFormValues {
  return {
    type,
    category: type === "income" ? "subscription" : "servers",
    amount: "",
    date: dateKey(new Date()),
    method: "transfer",
    centerId: "",
    description: "",
  }
}

export function transactionToFormValues(transaction: Transaction): TransactionFormValues {
  return {
    type: transaction.type,
    category: transaction.category,
    amount: String(transaction.amount),
    date: dateKey(transaction.date),
    method: transaction.method,
    centerId: transaction.centerId ?? "",
    description: transaction.description,
  }
}

/**
 * Sana: tahrirlashda kun o‘zgarmasa — asl vaqt saqlanadi (tartib buzilmasligi uchun),
 * aks holda tanlangan kunning boshlanishi (Toshkent vaqti).
 */
export function transactionFormToInput(values: TransactionFormValues, original?: Transaction): CreateTransactionInput {
  const keepTime = original && dateKey(original.date) === values.date
  return {
    type: values.type,
    category: values.category as TransactionCategory,
    amount: Number(values.amount.replace(/\s/g, "")),
    date: keepTime ? original.date : fromDateKey(values.date),
    method: values.method,
    centerId: values.centerId || null,
    description: values.description.trim(),
  }
}
