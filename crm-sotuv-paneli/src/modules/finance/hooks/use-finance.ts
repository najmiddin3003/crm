import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { services } from "@/services"
import type { DateRange, ID } from "@/services/core/types"

import type {
  CreateTransactionInput,
  TransactionListParams,
  TransactionType,
  UpdateTransactionInput,
} from "../types"

export const financeKeys = {
  all: ["finance"] as const,
  summary: () => [...financeKeys.all, "summary"] as const,
  monthly: (months: number) => [...financeKeys.all, "monthly", months] as const,
  breakdown: (type: TransactionType, range: DateRange) => [...financeKeys.all, "breakdown", type, range] as const,
  transactions: (params: TransactionListParams) => [...financeKeys.all, "transactions", params] as const,
  totals: (params: TransactionListParams) => [...financeKeys.all, "totals", params] as const,
}

export function useFinanceSummary() {
  return useQuery({ queryKey: financeKeys.summary(), queryFn: () => services.finance.getSummary() })
}

export function useMonthlyFinance(months = 12) {
  return useQuery({ queryKey: financeKeys.monthly(months), queryFn: () => services.finance.getMonthly(months) })
}

export function useFinanceBreakdown(type: TransactionType, range: DateRange) {
  return useQuery({
    queryKey: financeKeys.breakdown(type, range),
    queryFn: () => services.finance.getBreakdown(type, range),
    placeholderData: keepPreviousData,
  })
}

export function useTransactions(params: TransactionListParams = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: financeKeys.transactions(params),
    queryFn: () => services.finance.listTransactions(params),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  })
}

export function useTransactionTotals(params: TransactionListParams = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: financeKeys.totals(params),
    queryFn: () => services.finance.getTotals(params),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  })
}

/** Kirim/chiqim o‘zgarsa — barcha moliya ko‘rsatkichlari qayta hisoblanadi. */
function useInvalidateFinance() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: financeKeys.all })
}

export function useCreateTransaction() {
  const invalidate = useInvalidateFinance()
  return useMutation({
    mutationFn: (input: CreateTransactionInput) => services.finance.createTransaction(input),
    onSuccess: invalidate,
  })
}

export function useUpdateTransaction() {
  const invalidate = useInvalidateFinance()
  return useMutation({
    mutationFn: ({ id, input }: { id: ID; input: UpdateTransactionInput }) => services.finance.updateTransaction(id, input),
    onSuccess: invalidate,
  })
}

/** O‘chirish yo‘q — faqat sabab bilan bekor qilish (yozuv tarixda qoladi). */
export function useCancelTransaction() {
  const invalidate = useInvalidateFinance()
  return useMutation({
    mutationFn: ({ id, reason }: { id: ID; reason: string }) => services.finance.cancelTransaction(id, reason),
    onSuccess: invalidate,
  })
}
