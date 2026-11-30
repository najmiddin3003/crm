/**
 * Moliya — real backend adapteri. Endpoint'lar docs/API.md → "Moliya".
 */
import { http, seg } from "@/services/core/http"
import type { Paginated } from "@/services/core/types"

import type {
  CategoryBreakdownItem,
  FinanceSummary,
  MonthlyFinancePoint,
  Transaction,
  TransactionTotals,
} from "../types"
import type { FinanceService } from "./finance.service"

export const financeApiService: FinanceService = {
  getSummary: () => http.get<FinanceSummary>("/finance/summary"),
  getMonthly: (months) => http.get<MonthlyFinancePoint[]>("/finance/monthly", { months }),
  getBreakdown: (type, range) => http.get<CategoryBreakdownItem[]>("/finance/breakdown", { type, range }),

  listTransactions: (params = {}) => http.get<Paginated<Transaction>>("/transactions", { ...params }),
  getTotals: (params = {}) => http.get<TransactionTotals>("/transactions/totals", { ...params }),
  getTransaction: (id) => http.get<Transaction>(`/transactions/${seg(id)}`),
  createTransaction: (input) => http.post<Transaction>("/transactions", input),
  updateTransaction: (id, input) => http.put<Transaction>(`/transactions/${seg(id)}`, input),
  cancelTransaction: (id, reason) => http.post<Transaction>(`/transactions/${seg(id)}/cancel`, { reason }),
}
