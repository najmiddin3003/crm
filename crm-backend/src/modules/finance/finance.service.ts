/**
 * Moliya — g'azna (kirim/chiqim), ko'rsatkichlar, oylik va toifa hisobotlari
 * (docs/API.md → "Moliya"). Panelning demo rejimi bilan bir xil ishlaydi
 * (crm-sotuv-paneli/src/modules/finance/api/finance.mock.ts). Ruxsat yo'llarda tekshiriladi:
 * o'qish — `finance:view`, kiritish — `finance:manage` (direktor).
 *
 * Yozuv o'chirilmaydi — sabab bilan bekor qilinadi. Qoldiq, ko'rsatkich va hisobotlar faqat
 * `active` yozuvlardan; ro'yxatda bekor qilinganlar ham ko'rinadi (filtr bilan).
 */
import type { Types } from "mongoose"

import { AppError } from "../../http/errors.ts"
import { pageWindow, type Paginated } from "../../http/list-query.ts"
import {
  TASHKENT_TIMEZONE,
  tashkentMonthKey,
  tashkentMonthStart,
  tashkentYearMonth,
} from "../../lib/datetime.ts"
import { searchRegex } from "../../lib/text.ts"
import { Center } from "../centers/center.model.ts"
import { User } from "../users/user.model.ts"
import type { TransactionCategory, TransactionType } from "./constants.ts"
import type { BreakdownQuery, TransactionInput, TransactionListQuery } from "./finance.schemas.ts"
import { Transaction, type TransactionRecord } from "./transaction.model.ts"

type Filter = Record<string, unknown>

export type TransactionView = TransactionRecord & {
  centerName: string | null
  createdByName: string
  cancelledByName: string | null
}

export interface Actor {
  user: { _id: Types.ObjectId }
}

// --- Ko'rinish ---

const uniqueIds = (ids: (Types.ObjectId | null)[]) =>
  [...new Set(ids.filter((id) => id !== null).map((id) => id.toHexString()))]

async function centerNames(ids: (Types.ObjectId | null)[]): Promise<Map<string, string>> {
  const centers = await Center.find({ _id: { $in: uniqueIds(ids) } }, { name: 1 }).lean()
  return new Map(centers.map((center) => [center._id.toHexString(), center.name]))
}

async function userNames(ids: (Types.ObjectId | null)[]): Promise<Map<string, string>> {
  const users = await User.find({ _id: { $in: uniqueIds(ids) } }, { fullName: 1 }).lean()
  return new Map(users.map((user) => [user._id.toHexString(), user.fullName]))
}

async function toTransactionViews(records: TransactionRecord[]): Promise<TransactionView[]> {
  if (records.length === 0) return []
  const [centers, users] = await Promise.all([
    centerNames(records.map((record) => record.centerId)),
    userNames(records.flatMap((record) => [record.createdById, record.cancelledById])),
  ])
  const name = (names: Map<string, string>, id: Types.ObjectId | null) =>
    id ? (names.get(id.toHexString()) ?? null) : null
  return records.map((record) => ({
    ...record,
    centerName: name(centers, record.centerId),
    createdByName: name(users, record.createdById) ?? "",
    cancelledByName: name(users, record.cancelledById),
  }))
}

async function toTransactionView(record: TransactionRecord): Promise<TransactionView> {
  const [view] = await toTransactionViews([record])
  return view!
}

// --- Ro'yxat ---

/** Ro'yxat va jami uchun umumiy shart. Qidiruv: izoh, markaz nomi, bekor qilish sababi. */
async function listFilter(query: Omit<TransactionListQuery, "page" | "pageSize" | "sortBy" | "sortOrder">): Promise<Filter> {
  const filter: Filter = {}
  if (query.type) filter.type = query.type
  if (query.category) filter.category = query.category
  if (query.method) filter.method = query.method
  if (query.status) filter.status = query.status
  if (query.from || query.to) {
    filter.date = {
      ...(query.from ? { $gte: query.from } : {}),
      ...(query.to ? { $lte: query.to } : {}),
    }
  }
  if (query.search) {
    const regex = searchRegex(query.search)
    const centers = await Center.find({ name: regex }, { _id: 1 }).lean()
    filter.$or = [
      { description: regex },
      { cancelReason: regex },
      { centerId: { $in: centers.map((center) => center._id) } },
    ]
  }
  return filter
}

export async function listTransactions(query: TransactionListQuery): Promise<Paginated<TransactionView>> {
  const filter = await listFilter(query)
  const total = await Transaction.countDocuments(filter)
  const window = pageWindow(total, query.page, query.pageSize)
  const direction = query.sortOrder === "asc" ? 1 : -1
  const records = await Transaction.find(filter)
    .sort({ [query.sortBy ?? "date"]: direction, _id: direction })
    .skip(window.skip)
    .limit(query.pageSize)
    .lean()

  return {
    items: await toTransactionViews(records),
    total,
    page: window.page,
    pageSize: query.pageSize,
    totalPages: window.totalPages,
  }
}

/** Filtr bo'yicha jami — faqat amaldagi yozuvlar (status filtri "cancelled" bo'lsa — nol). */
export async function getTotals(query: TransactionListQuery) {
  const filter = await listFilter(query)
  const [row] = await Transaction.aggregate<{ income: number; expense: number; count: number }>([
    { $match: { $and: [filter, { status: "active" }] } },
    {
      $group: {
        _id: null,
        income: { $sum: { $cond: [{ $eq: ["$type", "income"] }, "$amount", 0] } },
        expense: { $sum: { $cond: [{ $eq: ["$type", "expense"] }, "$amount", 0] } },
        count: { $sum: 1 },
      },
    },
  ])
  return { income: row?.income ?? 0, expense: row?.expense ?? 0, count: row?.count ?? 0 }
}

export async function getTransaction(id: Types.ObjectId): Promise<TransactionView> {
  const record = await Transaction.findById(id).lean()
  if (!record) throw new AppError("not_found")
  return toTransactionView(record)
}

// --- Kiritish, tahrirlash, bekor qilish ---

async function assertCenterExists(centerId: Types.ObjectId | null) {
  if (centerId && !(await Center.exists({ _id: centerId }))) {
    throw new AppError("validation", undefined, { centerId: "invalid" })
  }
}

export async function createTransaction(actor: Actor, input: TransactionInput): Promise<TransactionView> {
  await assertCenterExists(input.centerId)
  const created = await Transaction.create({ ...input, createdById: actor.user._id, status: "active" })
  return toTransactionView(created.toObject())
}

/** Faqat amaldagi yozuv o'zgaradi: bekor qilingan → `409`, yo'q → `404`. */
async function updateActive(id: Types.ObjectId, changes: Partial<TransactionRecord>): Promise<TransactionView> {
  const updated = await Transaction.findOneAndUpdate(
    { _id: id, status: "active" },
    { $set: changes },
    { returnDocument: "after", runValidators: true }
  ).lean()
  if (updated) return toTransactionView(updated)
  throw new AppError((await Transaction.exists({ _id: id })) ? "conflict" : "not_found")
}

export async function updateTransaction(id: Types.ObjectId, input: TransactionInput): Promise<TransactionView> {
  await assertCenterExists(input.centerId)
  return updateActive(id, input)
}

export async function cancelTransaction(
  actor: Actor,
  id: Types.ObjectId,
  reason: string,
  now = new Date()
): Promise<TransactionView> {
  return updateActive(id, { status: "cancelled", cancelReason: reason, cancelledAt: now, cancelledById: actor.user._id })
}

// --- Ko'rsatkichlar va hisobotlar (faqat amaldagi yozuvlar) ---

const sumIf = (condition: unknown) => ({ $sum: { $cond: [condition, "$amount", 0] } })
const isType = (type: TransactionType) => ({ $eq: ["$type", type] })
const inRange = (start: Date, end: Date) => ({ $and: [{ $gte: ["$date", start] }, { $lt: ["$date", end] }] })

export async function getSummary(now = new Date()) {
  const { year, month } = tashkentYearMonth(now)
  const monthStart = tashkentMonthStart(year, month)
  const nextMonth = tashkentMonthStart(year, month + 1)
  const prevMonth = tashkentMonthStart(year, month - 1)
  const yearStart = tashkentMonthStart(year, 0)
  const nextYear = tashkentMonthStart(year + 1, 0)
  const both = (type: TransactionType, start: Date, end: Date) => sumIf({ $and: [isType(type), inRange(start, end)] })

  const [row] = await Transaction.aggregate<Record<string, number>>([
    { $match: { status: "active" } },
    {
      $group: {
        _id: null,
        balance: { $sum: { $cond: [isType("income"), "$amount", { $multiply: ["$amount", -1] }] } },
        monthIncome: both("income", monthStart, nextMonth),
        monthExpense: both("expense", monthStart, nextMonth),
        prevMonthIncome: both("income", prevMonth, monthStart),
        prevMonthExpense: both("expense", prevMonth, monthStart),
        yearIncome: both("income", yearStart, nextYear),
        yearExpense: both("expense", yearStart, nextYear),
      },
    },
  ])
  const value = (key: string) => row?.[key] ?? 0
  return {
    balance: value("balance"),
    monthIncome: value("monthIncome"),
    monthExpense: value("monthExpense"),
    monthProfit: value("monthIncome") - value("monthExpense"),
    prevMonthIncome: value("prevMonthIncome"),
    prevMonthExpense: value("prevMonthExpense"),
    yearIncome: value("yearIncome"),
    yearExpense: value("yearExpense"),
  }
}

/** Oxirgi `months` oy, eskidan yangiga; yozuvi yo'q oy — nollar bilan. */
export async function getMonthly(months: number, now = new Date()) {
  const { year, month } = tashkentYearMonth(now)
  const starts = Array.from({ length: months }, (_, i) => tashkentMonthStart(year, month - (months - 1 - i)))
  const rows = await Transaction.aggregate<{ _id: { month: string; type: TransactionType }; amount: number }>([
    { $match: { status: "active", date: { $gte: starts[0]!, $lt: tashkentMonthStart(year, month + 1) } } },
    {
      $group: {
        _id: { month: { $dateToString: { format: "%Y-%m", date: "$date", timezone: TASHKENT_TIMEZONE } }, type: "$type" },
        amount: { $sum: "$amount" },
      },
    },
  ])
  const totals = new Map(starts.map((start) => [tashkentMonthKey(start), { income: 0, expense: 0 }]))
  for (const row of rows) {
    const bucket = totals.get(row._id.month)
    if (bucket) bucket[row._id.type] += row.amount
  }
  return [...totals].map(([key, { income, expense }]) => ({ month: key, income, expense, profit: income - expense }))
}

/** Toifalar bo'yicha ulush (foizda, bir xona aniqlikda), kattasidan kichigiga. */
export async function getBreakdown(query: BreakdownQuery) {
  const rows = await Transaction.aggregate<{ _id: TransactionCategory; amount: number }>([
    { $match: { status: "active", type: query.type, date: { $gte: query.from, $lte: query.to } } },
    { $group: { _id: "$category", amount: { $sum: "$amount" } } },
    { $sort: { amount: -1, _id: 1 } },
  ])
  const total = rows.reduce((sum, row) => sum + row.amount, 0)
  return rows.map((row) => ({
    category: row._id,
    amount: row.amount,
    share: total ? Math.round((row.amount / total) * 1000) / 10 : 0,
  }))
}
