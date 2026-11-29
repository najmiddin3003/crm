import type { BaseEntity, DateRange, ID, ISODateString, ListParams } from "@/services/core/types"

export type TransactionType = "income" | "expense"

export const INCOME_CATEGORIES = ["subscription", "setup", "other_income"] as const
export const EXPENSE_CATEGORIES = [
  "servers",
  "domains",
  "salary",
  "marketing",
  "office",
  "other_expense",
] as const

export type IncomeCategory = (typeof INCOME_CATEGORIES)[number]
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]
export type TransactionCategory = IncomeCategory | ExpenseCategory

export type PaymentMethod = "cash" | "card" | "transfer"

/** Yozuv o‘chirilmaydi — noto‘g‘ri kiritilgan bo‘lsa sabab bilan bekor qilinadi (hisobotlarga kirmaydi). */
export type TransactionStatus = "active" | "cancelled"

/** G‘azna yozuvi (kirim yoki chiqim). Summalar so‘mda, butun son. */
export interface Transaction extends BaseEntity {
  type: TransactionType
  category: TransactionCategory
  amount: number
  date: ISODateString
  description: string
  method: PaymentMethod
  centerId: ID | null
  centerName: string | null
  createdById: ID
  createdByName: string
  status: TransactionStatus
  cancelReason: string | null
  cancelledAt: ISODateString | null
  cancelledById: ID | null
  cancelledByName: string | null
}

export interface TransactionListParams extends ListParams<"date" | "amount"> {
  type?: TransactionType
  category?: TransactionCategory
  method?: PaymentMethod
  status?: TransactionStatus
  range?: DateRange
}

export interface CreateTransactionInput {
  type: TransactionType
  category: TransactionCategory
  amount: number
  date: ISODateString
  description: string
  method: PaymentMethod
  centerId: ID | null
}

/** Filtr bo‘yicha jami (faqat amaldagi yozuvlar, sahifalashsiz). */
export interface TransactionTotals {
  income: number
  expense: number
  /** Mos kelgan amaldagi yozuvlar soni. */
  count: number
}

/** Tahrirlashda barcha maydonlar yuboriladi (turi o‘zgarsa — toifa ham mos bo‘lishi kerak). */
export type UpdateTransactionInput = CreateTransactionInput

export interface FinanceSummary {
  /** G‘azna qoldig‘i. */
  balance: number
  monthIncome: number
  monthExpense: number
  monthProfit: number
  prevMonthIncome: number
  prevMonthExpense: number
  yearIncome: number
  yearExpense: number
}

export interface MonthlyFinancePoint {
  /** "2026-11" */
  month: string
  income: number
  expense: number
  profit: number
}

export interface CategoryBreakdownItem {
  category: TransactionCategory
  amount: number
  /** Ulush, foizda. */
  share: number
}
