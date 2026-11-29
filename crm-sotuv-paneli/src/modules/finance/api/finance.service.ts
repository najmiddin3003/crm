import type { DateRange, ID, Paginated } from "@/services/core/types"

import type {
  CategoryBreakdownItem,
  CreateTransactionInput,
  FinanceSummary,
  MonthlyFinancePoint,
  Transaction,
  TransactionListParams,
  TransactionTotals,
  TransactionType,
  UpdateTransactionInput,
} from "../types"

/**
 * Moliya service shartnomasi (faqat direktor): g‘azna, tushum, daromad, hisobotlar.
 * Ruxsatlar: o‘qish — `finance:view`, kirim/chiqim kiritish — `finance:manage`.
 * Yozuvlar o‘chirilmaydi: `cancelTransaction` — sabab bilan bekor qilish (ko‘rsatkichlarga kirmaydi).
 */
export interface FinanceService {
  getSummary(): Promise<FinanceSummary>
  /** Oxirgi `months` oy bo‘yicha kirim/chiqim/foyda (eskidan yangiga). */
  getMonthly(months: number): Promise<MonthlyFinancePoint[]>
  getBreakdown(type: TransactionType, range: DateRange): Promise<CategoryBreakdownItem[]>
  listTransactions(params?: TransactionListParams): Promise<Paginated<Transaction>>
  /** Ro‘yxat filtrlari bo‘yicha jami kirim/chiqim — bekor qilinganlar hisobga olinmaydi. */
  getTotals(params?: TransactionListParams): Promise<TransactionTotals>
  getTransaction(id: ID): Promise<Transaction>
  createTransaction(input: CreateTransactionInput): Promise<Transaction>
  /** Bekor qilingan yozuvni tahrirlab bo‘lmaydi → `conflict`. */
  updateTransaction(id: ID, input: UpdateTransactionInput): Promise<Transaction>
  /** Sabab majburiy (kamida 3 belgi). Qayta bekor qilish → `conflict`. */
  cancelTransaction(id: ID, reason: string): Promise<Transaction>
}
