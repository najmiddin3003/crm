/**
 * Moliya API — haqiqiy MongoDB va demo ma'lumotlar bilan.
 * Demo: 253 yozuv (13 oy), 2 tasi bekor qilingan. Kutilgan qiymatlar bazadagi yozuvlardan
 * alohida (Intl, Asia/Tashkent) hisoblanadi — aggregatsiya natijasi shu bilan solishtiriladi.
 */
import assert from "node:assert/strict"
import { after, before, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { createApp } from "../src/app.ts"
import { connectMongo, disconnectMongo } from "../src/db/mongo.ts"
import { loadDemoData, seedDatabase } from "../src/db/seed.ts"
import { DAY_MS, startOfTashkentDay } from "../src/lib/datetime.ts"
import { Transaction, type TransactionRecord } from "../src/modules/finance/transaction.model.ts"
import { apiClient } from "./helpers/api.ts"
import { startTestMongo, type TestMongo } from "./helpers/mongo.ts"
import { listen, silentLogger, type TestServer } from "./helpers/server.ts"

const DEMO_DIR = fileURLToPath(new URL("../../crm-sotuv-paneli/demo-data", import.meta.url))

const DIRECTOR_ID = "65a000000000000000000001"
const CANCELLED_EXPENSE = "6ae729c08a014b251440f156" // 45 mln, "ortiqcha nol"
const BILIM_PLUS = "Bilim Plus"

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

let mongo: TestMongo
let server: TestServer
let api: ReturnType<typeof apiClient>
const tokens: Record<"director" | "it" | "sales", string> = { director: "", it: "", sales: "" }

const get = (path: string, token = tokens.director) => api.call<Json>("GET", path, { token })
const send = (method: string, path: string, body: unknown, token = tokens.director) =>
  api.call<Json>(method, path, { token, body })

const monthFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent", year: "numeric", month: "2-digit" })
const monthOf = (date: Date) => monthFormatter.format(date).slice(0, 7)

async function activeRows(): Promise<TransactionRecord[]> {
  return Transaction.find({ status: "active" }).lean()
}

const sum = (rows: TransactionRecord[], type: "income" | "expense") =>
  rows.filter((row) => row.type === type).reduce((total, row) => total + row.amount, 0)

const input = (overrides: Json = {}) => ({
  type: "expense",
  category: "servers",
  amount: 1_250_000,
  date: new Date(startOfTashkentDay().getTime() + 10 * 60 * 60 * 1000).toISOString(),
  description: "  VPS uchun to'lov ",
  method: "card",
  centerId: null,
  ...overrides,
})

before(async () => {
  mongo = await startTestMongo()
  await connectMongo({ uri: mongo.uri, dbName: "crm_finance_test", logger: silentLogger, autoIndex: false })
  await seedDatabase(loadDemoData(DEMO_DIR))
  server = await listen(createApp({ logger: silentLogger, checkDb: async () => true }))
  api = apiClient(server.url)
  tokens.director = await api.loginAs("direktor@demo.test")
  tokens.it = await api.loginAs("it@demo.test")
  tokens.sales = await api.loginAs("sotuv1@demo.test")
})

after(async () => {
  await server?.close()
  await disconnectMongo()
  await mongo?.stop()
})

describe("ruxsatlar", () => {
  it("kirmagan — 401, IT va sotuv — 403, direktor — 200", async () => {
    assert.equal((await api.call("GET", "/api/finance/summary")).status, 401)
    for (const path of ["/api/finance/summary", "/api/transactions", "/api/finance/monthly"]) {
      assert.equal((await get(path, tokens.it)).status, 403, path)
      assert.equal((await get(path, tokens.sales)).status, 403, path)
      assert.equal((await get(path)).status, 200, path)
    }
    assert.equal((await send("POST", "/api/transactions", input(), tokens.it)).status, 403)
  })

  it("DELETE yo'q — yozuv o'chirilmaydi", async () => {
    assert.equal((await send("DELETE", `/api/transactions/${CANCELLED_EXPENSE}`, undefined)).status, 404)
    assert.ok(await Transaction.exists({ _id: CANCELLED_EXPENSE }))
  })
})

describe("ko'rsatkichlar va hisobotlar", () => {
  it("summary — faqat amaldagi yozuvlar, oy va yil Toshkent vaqti bo'yicha", async () => {
    const rows = await activeRows()
    const now = new Date()
    const current = monthOf(now)
    const prevDate = new Date(Date.UTC(Number(current.slice(0, 4)), Number(current.slice(5, 7)) - 2, 15))
    const prev = monthOf(prevDate)
    const year = current.slice(0, 4)
    const inMonth = (key: string) => rows.filter((row) => monthOf(row.date) === key)
    const inYear = rows.filter((row) => monthOf(row.date).startsWith(year))

    const { body } = await get("/api/finance/summary")
    assert.deepEqual(body, {
      balance: sum(rows, "income") - sum(rows, "expense"),
      monthIncome: sum(inMonth(current), "income"),
      monthExpense: sum(inMonth(current), "expense"),
      monthProfit: sum(inMonth(current), "income") - sum(inMonth(current), "expense"),
      prevMonthIncome: sum(inMonth(prev), "income"),
      prevMonthExpense: sum(inMonth(prev), "expense"),
      yearIncome: sum(inYear, "income"),
      yearExpense: sum(inYear, "expense"),
    })
    assert.ok(body.monthIncome > 0 && body.prevMonthIncome > 0)
  })

  it("monthly — eskidan yangiga, oxirgisi joriy oy, bo'sh oylar nol; oylar soni 1–36", async () => {
    const rows = await activeRows()
    const body = (await get("/api/finance/monthly?months=12")).body as Json[]
    assert.equal(body.length, 12)
    assert.equal(body.at(-1)!.month, monthOf(new Date()))
    for (const point of body) {
      const month = rows.filter((row) => monthOf(row.date) === point.month)
      assert.equal(point.income, sum(month, "income"), point.month)
      assert.equal(point.expense, sum(month, "expense"), point.month)
      assert.equal(point.profit, point.income - point.expense)
    }
    const keys = body.map((point: Json) => point.month)
    assert.deepEqual(keys, [...keys].sort())

    const long = (await get("/api/finance/monthly?months=100")).body
    assert.equal(long.length, 36)
    assert.equal(long[0].income + long[0].expense, 0) // demo ma'lumot 13 oylik
    assert.equal((await get("/api/finance/monthly?months=0")).body.length, 1)
    assert.equal((await get("/api/finance/monthly")).body.length, 12)
    assert.equal((await get("/api/finance/monthly?months=abc")).status, 400)
  })

  it("breakdown — toifalar ulushi, kattasidan kichigiga; oraliq majburiy", async () => {
    const from = new Date(Date.now() - 90 * DAY_MS).toISOString()
    const to = new Date().toISOString()
    const body = (await get(`/api/finance/breakdown?type=expense&from=${from}&to=${to}`)).body as Json[]
    const rows = (await activeRows()).filter(
      (row) => row.type === "expense" && row.date >= new Date(from) && row.date <= new Date(to)
    )
    const expected = new Map<string, number>()
    for (const row of rows) expected.set(row.category, (expected.get(row.category) ?? 0) + row.amount)

    assert.equal(body.length, expected.size)
    for (const item of body) assert.equal(item.amount, expected.get(item.category))
    assert.ok(body.every((item: Json, i: number) => i === 0 || body[i - 1]!.amount >= item.amount))
    const shares = body.reduce((total: number, item: Json) => total + item.share, 0)
    assert.ok(Math.abs(shares - 100) < 0.5, String(shares))

    const missing = await get(`/api/finance/breakdown?type=expense&from=${from}`)
    assert.equal(missing.status, 400)
    assert.deepEqual(missing.body.fieldErrors, { to: "required" })
  })
})

describe("kirim-chiqimlar ro'yxati", () => {
  it("standart — sana bo'yicha yangidan eskiga, nomlar bilan; bekor qilinganlar ham ko'rinadi", async () => {
    const { body } = await get("/api/transactions?pageSize=100")
    assert.equal(body.total, 253)
    assert.equal(body.totalPages, 3)
    const dates = body.items.map((item: Json) => item.date)
    assert.deepEqual(dates, [...dates].sort().reverse())
    assert.ok(body.items.every((item: Json) => item.createdByName.length > 0))
    assert.ok(body.items.some((item: Json) => item.centerName !== null))

    const cancelled = (await get("/api/transactions?status=cancelled")).body
    assert.equal(cancelled.total, 2)
    assert.ok(cancelled.items.every((item: Json) => item.cancelledByName && item.cancelReason))
  })

  it("filtrlar, summa bo'yicha saralash, sahifa oshib ketsa — oxirgi sahifa", async () => {
    const income = (await get("/api/transactions?type=income&category=setup&method=transfer&pageSize=100")).body
    assert.ok(income.total > 0)
    assert.ok(
      income.items.every((item: Json) => item.type === "income" && item.category === "setup" && item.method === "transfer")
    )

    const byAmount = (await get("/api/transactions?sortBy=amount&sortOrder=asc&pageSize=100")).body.items
    assert.ok(byAmount.every((item: Json, i: number) => i === 0 || byAmount[i - 1].amount <= item.amount))

    const last = (await get("/api/transactions?page=99")).body
    assert.equal(last.page, 26)
    assert.equal(last.items.length, 3)
  })

  it("qidiruv — izoh, markaz nomi, bekor qilish sababi; sana oralig'i", async () => {
    const byCenter = (await get(`/api/transactions?search=${encodeURIComponent(BILIM_PLUS)}&pageSize=100`)).body
    assert.ok(byCenter.total > 0)
    assert.ok(
      byCenter.items.every((item: Json) => item.centerName === BILIM_PLUS || /bilim plus/i.test(item.description))
    )
    const byReason = (await get("/api/transactions?search=ortiqcha%20nol")).body
    assert.deepEqual(
      byReason.items.map((item: Json) => item._id),
      [CANCELLED_EXPENSE]
    )

    const from = new Date(Date.now() - 30 * DAY_MS)
    const to = new Date()
    const ranged = (await get(`/api/transactions?from=${from.toISOString()}&to=${to.toISOString()}&pageSize=100`)).body
    const expected = await Transaction.countDocuments({ date: { $gte: from, $lte: to } })
    assert.equal(ranged.total, expected)
    assert.ok(expected > 0)
  })

  it("totals — filtr bo'yicha, faqat amaldagi yozuvlar", async () => {
    const all = (await get("/api/transactions/totals")).body
    const rows = await activeRows()
    assert.deepEqual(all, { income: sum(rows, "income"), expense: sum(rows, "expense"), count: rows.length })

    const onlyCancelled = (await get("/api/transactions/totals?status=cancelled")).body
    assert.deepEqual(onlyCancelled, { income: 0, expense: 0, count: 0 })

    const servers = (await get("/api/transactions/totals?category=servers")).body
    assert.equal(servers.income, 0)
    assert.equal(servers.expense, sum(rows.filter((row) => row.category === "servers"), "expense"))
  })

  it("noto'g'ri filtr — 400, noto'g'ri ID — 404", async () => {
    assert.equal((await get("/api/transactions?type=gift")).status, 400)
    assert.equal((await get("/api/transactions?from=kecha")).status, 400)
    assert.equal((await get("/api/transactions/abc")).status, 404)
    assert.equal((await get("/api/transactions/6a0000000000000000000000")).status, 404)
  })
})

describe("kiritish, tahrirlash, bekor qilish", () => {
  it("yangi yozuv — 201, kim kiritgani, markaz nomi; status tanadan olinmaydi", async () => {
    const center = (await get("/api/transactions?search=Bilim%20Plus")).body.items[0]
    const res = await send("POST", "/api/transactions", {
      ...input({ type: "income", category: "subscription", centerId: center.centerId }),
      status: "cancelled",
      createdById: "65a000000000000000000003",
    })
    assert.equal(res.status, 201)
    assert.equal(res.body.status, "active")
    assert.equal(res.body.createdById, DIRECTOR_ID)
    assert.ok(res.body.createdByName.length > 0)
    assert.equal(res.body.centerName, BILIM_PLUS)
    assert.equal(res.body.description, "VPS uchun to'lov")
  })

  it("tekshiruv: toifa turiga mos, summa musbat butun, sana kelajakda emas, markaz mavjud", async () => {
    const tomorrow = new Date(startOfTashkentDay().getTime() + DAY_MS).toISOString()
    const cases: [Json, Json][] = [
      [input({ type: "income", category: "servers" }), { category: "invalid" }],
      [input({ amount: 0 }), { amount: "invalid" }],
      [input({ amount: 12.5 }), { amount: "invalid" }],
      [input({ date: tomorrow }), { date: "future" }],
      [input({ description: "   " }), { description: "required" }],
      [input({ method: "crypto" }), { method: "invalid" }],
      [input({ centerId: "6a0000000000000000000000" }), { centerId: "invalid" }],
    ]
    for (const [body, fieldErrors] of cases) {
      const res = await send("POST", "/api/transactions", body)
      assert.equal(res.status, 400, JSON.stringify(body))
      assert.deepEqual(res.body.fieldErrors, fieldErrors)
    }
    // Bugungi kun oxiri — hali kelajak emas.
    const endOfToday = new Date(startOfTashkentDay().getTime() + DAY_MS - 1).toISOString()
    assert.equal((await send("POST", "/api/transactions", input({ date: endOfToday }))).status, 201)
  })

  it("tahrirlash — barcha maydonlar; yo'q yozuv — 404", async () => {
    const created = (await send("POST", "/api/transactions", input())).body
    const res = await send("PUT", `/api/transactions/${created._id}`, input({ type: "income", category: "setup", amount: 7_000_000 }))
    assert.equal(res.status, 200)
    assert.equal(res.body.type, "income")
    assert.equal(res.body.amount, 7_000_000)
    assert.equal(res.body.createdById, DIRECTOR_ID)
    assert.equal((await send("PUT", "/api/transactions/6a0000000000000000000000", input())).status, 404)
  })

  it("bekor qilish — sabab majburiy; qoldiqdan chiqadi; qayta bekor qilish va tahrirlash — 409", async () => {
    const created = (await send("POST", "/api/transactions", input({ amount: 3_000_000 }))).body
    const before = (await get("/api/finance/summary")).body.balance

    const short = await send("POST", `/api/transactions/${created._id}/cancel`, { reason: " ab " })
    assert.equal(short.status, 400)
    assert.deepEqual(short.body.fieldErrors, { reason: "required" })

    const res = await send("POST", `/api/transactions/${created._id}/cancel`, { reason: "  Xato kiritilgan " })
    assert.equal(res.status, 200)
    assert.equal(res.body.status, "cancelled")
    assert.equal(res.body.cancelReason, "Xato kiritilgan")
    assert.equal(res.body.cancelledById, DIRECTOR_ID)
    assert.ok(res.body.cancelledByName.length > 0 && res.body.cancelledAt)

    // Chiqim bekor qilindi — qoldiq shuncha oshadi.
    assert.equal((await get("/api/finance/summary")).body.balance, before + 3_000_000)
    assert.equal((await send("POST", `/api/transactions/${created._id}/cancel`, { reason: "Yana bir bor" })).status, 409)
    assert.equal((await send("PUT", `/api/transactions/${created._id}`, input())).status, 409)
    assert.equal((await send("POST", "/api/transactions/6a0000000000000000000000/cancel", { reason: "Sabab" })).status, 404)
  })
})
