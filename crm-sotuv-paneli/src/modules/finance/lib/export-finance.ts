import type { Translator } from "@/i18n"
import { services } from "@/services"
import { downloadCsv } from "@/shared/lib/csv"
import { dateKey, formatDateTime, formatMonthKey } from "@/shared/lib/datetime"

import type { MonthlyFinancePoint, Transaction, TransactionListParams } from "../types"
import { profitMargin } from "./periods"

/**
 * Kirim-chiqimlar: joriy filtrlar bo‘yicha BARCHA sahifalar CSV'ga.
 * Summa — oddiy son (Excel hisoblay olishi uchun), turi (kirim/chiqim) alohida ustunda.
 */
export async function exportTransactionsCsv(params: TransactionListParams, t: Translator): Promise<number> {
  const items: Transaction[] = []
  let page = 1
  let totalPages = 1
  do {
    const result = await services.finance.listTransactions({ ...params, page, pageSize: 100 })
    items.push(...result.items)
    totalPages = result.totalPages
    page += 1
  } while (page <= totalPages)

  const header = [
    t("finance.columns.date"),
    t("finance.form.type"),
    t("finance.columns.category"),
    t("finance.columns.amount"),
    t("finance.columns.method"),
    t("finance.form.center"),
    t("finance.columns.description"),
    t("finance.columns.status"),
    t("finance.cancelDialog.reason"),
    t("finance.columns.createdBy"),
  ]
  const rows = items.map((item) => [
    formatDateTime(item.date),
    t(`enums.transactionType.${item.type}`),
    t(`enums.transactionCategory.${item.category}`),
    // Summa musbat, yo‘nalishi "Turi" ustunida (filtrlash va yig‘ish Excel'da oson).
    item.amount,
    t(`enums.paymentMethod.${item.method}`),
    item.centerName ?? "",
    item.description,
    t(`finance.status.${item.status}`),
    item.cancelReason ?? "",
    item.createdByName,
  ])
  downloadCsv(`gazna-${dateKey(new Date())}.csv`, [header, ...rows])
  return items.length
}

/** Oylik hisobot (ekrandagi jadval) — CSV. Oxirida jami qatori. */
export function exportMonthlyReportCsv(points: MonthlyFinancePoint[], t: Translator) {
  const header = [
    t("finance.reports.columns.month"),
    t("finance.reports.columns.income"),
    t("finance.reports.columns.expense"),
    t("finance.reports.columns.profit"),
    `${t("finance.reports.columns.margin")}, %`,
  ]
  const margin = (income: number, expense: number) => {
    const value = profitMargin(income, expense)
    return value === null ? "" : String(value).replace(".", ",")
  }
  const rows = points.map((point) => [
    formatMonthKey(point.month),
    point.income,
    point.expense,
    point.profit,
    margin(point.income, point.expense),
  ])
  const income = points.reduce((sum, p) => sum + p.income, 0)
  const expense = points.reduce((sum, p) => sum + p.expense, 0)
  rows.push([t("finance.reports.total"), income, expense, income - expense, margin(income, expense)])
  downloadCsv(`oylik-hisobot-${dateKey(new Date())}.csv`, [header, ...rows])
}
