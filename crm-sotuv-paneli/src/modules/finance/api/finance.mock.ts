import { AppError } from "@/services/core/errors"
import { requireAny, withRequest } from "@/services/mock/context"
import {
  findCenterName,
  findUserName,
  saveDb,
  type MockDatabase,
  type TransactionRecord,
} from "@/services/mock/db"
import { clone, matchesSearch, newObjectId, nowIso, paginate, sortItems } from "@/services/mock/utils"
import { dateKey, getZonedParts, lastMonthKeys, monthKey } from "@/shared/lib/datetime"

import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type CategoryBreakdownItem,
  type CreateTransactionInput,
  type Transaction,
  type TransactionCategory,
  type TransactionListParams,
  type UpdateTransactionInput,
} from "../types"
import type { FinanceService } from "./finance.service"

function toTransaction(db: MockDatabase, record: TransactionRecord): Transaction {
  return clone({
    ...record,
    centerName: findCenterName(db, record.centerId),
    createdByName: findUserName(db, record.createdById),
    cancelledByName: record.cancelledById ? findUserName(db, record.cancelledById) : null,
  })
}

/** Ko‘rsatkich va hisobotlar faqat amaldagi (bekor qilinmagan) yozuvlardan. */
const activeRows = (db: MockDatabase) => db.transactions.filter((t) => t.status === "active")

function findTransaction(db: MockDatabase, id: string): TransactionRecord {
  const record = db.transactions.find((t) => t._id === id)
  if (!record) throw new AppError("not_found")
  return record
}

const signed = (t: TransactionRecord) => (t.type === "income" ? t.amount : -t.amount)

function sumBy(rows: TransactionRecord[], type: "income" | "expense") {
  return rows.reduce((sum, t) => (t.type === type ? sum + t.amount : sum), 0)
}

function validateTransaction(db: MockDatabase, input: CreateTransactionInput) {
  const errors: Record<string, string> = {}
  const allowed: readonly TransactionCategory[] = input.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  if (input.type !== "income" && input.type !== "expense") errors.type = "invalid"
  if (!allowed.includes(input.category)) errors.category = "invalid"
  if (!Number.isInteger(input.amount) || input.amount <= 0) errors.amount = "invalid"
  if (Number.isNaN(Date.parse(input.date))) errors.date = "invalid"
  // Kelajakdagi sana bilan yozuv kiritilmaydi (Toshkent vaqti bo‘yicha bugungacha).
  else if (dateKey(input.date) > dateKey(new Date())) errors.date = "future"
  if (!input.description?.trim()) errors.description = "required"
  if (input.centerId && !db.centers.some((c) => c._id === input.centerId)) errors.centerId = "invalid"
  if (Object.keys(errors).length > 0) throw new AppError("validation", undefined, errors)
}

/** Ro‘yxat va jami uchun umumiy filtr (backend'da — bitta so‘rov sharti). */
function filterTransactions(db: MockDatabase, params: TransactionListParams): Transaction[] {
  let rows = db.transactions.map((record) => toTransaction(db, record))
  if (params.type) rows = rows.filter((t) => t.type === params.type)
  if (params.category) rows = rows.filter((t) => t.category === params.category)
  if (params.method) rows = rows.filter((t) => t.method === params.method)
  if (params.status) rows = rows.filter((t) => t.status === params.status)
  if (params.range) {
    const from = Date.parse(params.range.from)
    const to = Date.parse(params.range.to)
    rows = rows.filter((t) => {
      const at = Date.parse(t.date)
      return at >= from && at <= to
    })
  }
  return rows.filter((t) => matchesSearch(params.search, t.description, t.centerName, t.cancelReason))
}

export const financeMockService: FinanceService = {
  getSummary() {
    return withRequest((db, user) => {
      requireAny(user, "finance:view")
      const [prevMonth, currentMonth] = lastMonthKeys(2)
      const currentYear = getZonedParts(new Date()).year
      const rows = activeRows(db)
      const inMonth = (key: string) => rows.filter((t) => monthKey(t.date) === key)
      const thisYear = rows.filter((t) => getZonedParts(t.date).year === currentYear)
      const month = inMonth(currentMonth)
      const prev = inMonth(prevMonth)

      return {
        balance: rows.reduce((sum, t) => sum + signed(t), 0),
        monthIncome: sumBy(month, "income"),
        monthExpense: sumBy(month, "expense"),
        monthProfit: sumBy(month, "income") - sumBy(month, "expense"),
        prevMonthIncome: sumBy(prev, "income"),
        prevMonthExpense: sumBy(prev, "expense"),
        yearIncome: sumBy(thisYear, "income"),
        yearExpense: sumBy(thisYear, "expense"),
      }
    })
  },

  getMonthly(months) {
    return withRequest((db, user) => {
      requireAny(user, "finance:view")
      const keys = lastMonthKeys(Math.min(Math.max(months, 1), 36))
      const totals = new Map(keys.map((key) => [key, { income: 0, expense: 0 }]))
      for (const t of activeRows(db)) {
        const bucket = totals.get(monthKey(t.date))
        if (bucket) bucket[t.type] += t.amount
      }
      return keys.map((month) => {
        const { income, expense } = totals.get(month)!
        return { month, income, expense, profit: income - expense }
      })
    })
  },

  getBreakdown(type, range) {
    return withRequest((db, user) => {
      requireAny(user, "finance:view")
      const from = Date.parse(range.from)
      const to = Date.parse(range.to)
      const rows = activeRows(db).filter((t) => {
        const at = Date.parse(t.date)
        return t.type === type && at >= from && at <= to
      })
      const total = rows.reduce((sum, t) => sum + t.amount, 0)
      const byCategory = new Map<TransactionCategory, number>()
      for (const t of rows) byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + t.amount)

      const items: CategoryBreakdownItem[] = [...byCategory].map(([category, amount]) => ({
        category,
        amount,
        share: total ? Math.round((amount / total) * 1000) / 10 : 0,
      }))
      return sortItems(items, (i) => i.amount, "desc")
    })
  },

  listTransactions(params = {}) {
    return withRequest((db, user) => {
      requireAny(user, "finance:view")
      let rows = filterTransactions(db, params)
      rows = sortItems(rows, (t) => t[params.sortBy ?? "date"], params.sortOrder ?? "desc")
      return paginate(rows, params)
    })
  },

  getTotals(params = {}) {
    return withRequest((db, user) => {
      requireAny(user, "finance:view")
      const rows = filterTransactions(db, params).filter((t) => t.status === "active")
      return {
        income: rows.reduce((sum, t) => (t.type === "income" ? sum + t.amount : sum), 0),
        expense: rows.reduce((sum, t) => (t.type === "expense" ? sum + t.amount : sum), 0),
        count: rows.length,
      }
    })
  },

  getTransaction(id) {
    return withRequest((db, user) => {
      requireAny(user, "finance:view")
      return toTransaction(db, findTransaction(db, id))
    })
  },

  createTransaction(input) {
    return withRequest((db, user) => {
      requireAny(user, "finance:manage")
      validateTransaction(db, input)
      const at = nowIso()
      const record: TransactionRecord = {
        _id: newObjectId(),
        type: input.type,
        category: input.category,
        amount: input.amount,
        date: input.date,
        description: input.description.trim(),
        method: input.method,
        centerId: input.centerId,
        createdById: user._id,
        status: "active",
        cancelReason: null,
        cancelledAt: null,
        cancelledById: null,
        createdAt: at,
        updatedAt: at,
      }
      db.transactions.push(record)
      saveDb()
      return toTransaction(db, record)
    })
  },

  updateTransaction(id, input: UpdateTransactionInput) {
    return withRequest((db, user) => {
      requireAny(user, "finance:manage")
      const record = findTransaction(db, id)
      if (record.status === "cancelled") throw new AppError("conflict")
      validateTransaction(db, input)
      Object.assign(record, {
        type: input.type,
        category: input.category,
        amount: input.amount,
        date: input.date,
        description: input.description.trim(),
        method: input.method,
        centerId: input.centerId,
        updatedAt: nowIso(),
      })
      saveDb()
      return toTransaction(db, record)
    })
  },

  cancelTransaction(id, reason) {
    return withRequest((db, user) => {
      requireAny(user, "finance:manage")
      const record = findTransaction(db, id)
      if (record.status === "cancelled") throw new AppError("conflict")
      if (!reason || reason.trim().length < 3) throw new AppError("validation", undefined, { reason: "required" })
      const at = nowIso()
      Object.assign(record, {
        status: "cancelled",
        cancelReason: reason.trim(),
        cancelledAt: at,
        cancelledById: user._id,
        updatedAt: at,
      })
      saveDb()
      return toTransaction(db, record)
    })
  },
}
