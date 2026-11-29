"use client"

import { useMutation } from "@tanstack/react-query"

import { useT } from "@/i18n/client"

import { exportTransactionsCsv } from "../lib/export-finance"
import type { TransactionListParams } from "../types"

/** Joriy filtrlar bo‘yicha kirim-chiqimlarni CSV qilib yuklab beradi. Natija — yozuvlar soni. */
export function useExportTransactions() {
  const t = useT()
  return useMutation({
    mutationFn: (params: TransactionListParams) => exportTransactionsCsv(params, t),
  })
}
