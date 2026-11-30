/** Moliya — panel tiplari bilan bir xil (crm-sotuv-paneli/src/modules/finance/types.ts). */

export const TRANSACTION_TYPES = ["income", "expense"] as const
export type TransactionType = (typeof TRANSACTION_TYPES)[number]

export const INCOME_CATEGORIES = ["subscription", "setup", "other_income"] as const
export const EXPENSE_CATEGORIES = ["servers", "domains", "salary", "marketing", "office", "other_expense"] as const
export const TRANSACTION_CATEGORIES = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES] as const
export type TransactionCategory = (typeof TRANSACTION_CATEGORIES)[number]

export const PAYMENT_METHODS = ["cash", "card", "transfer"] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

/** Yozuv o'chirilmaydi — sabab bilan bekor qilinadi (hisobotlarga kirmaydi). */
export const TRANSACTION_STATUSES = ["active", "cancelled"] as const
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number]

export function isCategoryOfType(type: TransactionType, category: string): boolean {
  const list: readonly string[] = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  return list.includes(category)
}
